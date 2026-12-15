import "server-only";

import { inflateSync } from "node:zlib";

import type { FileMime } from "@/lib/contracts/files";
import type { createAdminClient } from "@/lib/supabase/admin";

/**
 * The file check (design.md 5.2). Order, refusing at the first problem: size, cache time, type,
 * location. Everything below the storage calls is pure, so it is tested with small byte fixtures.
 * Photos are re-encoded in the browser, which drops location data; this is the server's second look.
 */

export type CheckCode = "file_too_large" | "cache_time" | "file_type" | "photo_location";
/** The object was gone, or was swapped while we read it. Shown as "add the file again". */
export type ObjectCode = "file_missing" | "file_changed";

export type BytesResult = { ok: true; mime: FileMime } | { ok: false; code: CheckCode };

// Type from the first bytes ------------------------------------------------------------------------

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d];
const JPG_MAGIC = [0xff, 0xd8, 0xff];
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function startsWith(bytes: Uint8Array, magic: number[]): boolean {
  if (bytes.length < magic.length) return false;
  return magic.every((value, index) => bytes[index] === value);
}

/** What the bytes say the file is. The name and the stated type are never used. */
export function sniffMime(bytes: Uint8Array): FileMime | null {
  if (startsWith(bytes, PDF_MAGIC)) return "application/pdf";
  if (startsWith(bytes, JPG_MAGIC)) return "image/jpeg";
  if (startsWith(bytes, PNG_MAGIC)) return "image/png";
  return null;
}

// Cache time ---------------------------------------------------------------------------------------

/**
 * A supabase-js upload with cacheControl "0" is stored as "max-age=0" (tests/api/homework.test.ts).
 * A raw upload keeps the header it was sent with, so a student can choose it. Anything that isn't
 * exactly one of these is refused: a cache may ignore a header it can't read, and keep the file (C31).
 */
export function cacheControlAllowed(value: string | null | undefined): boolean {
  const text = value?.trim().toLowerCase() ?? "";
  if (text === "no-cache" || text === "no-store") return true;
  const age = /^max-age=(\d{1,6})$/.exec(text);
  return age !== null && Number(age[1]) <= 60;
}

// Readers that never go out of bounds ----------------------------------------------------------------

/** Anything we cannot read safely. It ends the scan and the file is refused as `file_type` (C32). */
class Unreadable extends Error {}

/** Found location data. */
class HasLocation extends Error {}

const unreadable = (): never => {
  throw new Unreadable();
};

function u16(b: Uint8Array, at: number, little: boolean): number {
  if (at < 0 || at + 2 > b.length) return unreadable();
  return little ? b[at] | (b[at + 1] << 8) : (b[at] << 8) | b[at + 1];
}

function u32(b: Uint8Array, at: number, little: boolean): number {
  if (at < 0 || at + 4 > b.length) return unreadable();
  const x = little
    ? b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)
    : (b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3];
  return x >>> 0;
}

function ascii(b: Uint8Array, at: number, text: string): boolean {
  if (at + text.length > b.length) return false;
  for (let i = 0; i < text.length; i++) if (b[at + i] !== text.charCodeAt(i)) return false;
  return true;
}

// EXIF (TIFF) ----------------------------------------------------------------------------------------

const TAG_GPS_IFD = 0x8825;
const TAG_EXIF_IFD = 0x8769;
const TAG_INTEROP_IFD = 0xa005;
const TAG_SUB_IFDS = 0x014a;
const MAX_IFDS = 64;
const MAX_ENTRIES = 20000;
/** A photo has one Exif block. Each one allowed costs a scan, so a file can't bring thousands. */
const MAX_EXIF_BLOCKS = 4;

/**
 * Walks every IFD that can be reached (IFD0, the next-IFD chain such as IFD1, Exif, Interop and
 * SubIFDs) and throws `HasLocation` on a GPS IFD pointer. Each IFD is visited once, so a loop of
 * offsets is refused instead of followed.
 */
function scanTiff(b: Uint8Array, start: number): void {
  if (start + 8 > b.length) unreadable();
  let little: boolean;
  if (b[start] === 0x49 && b[start + 1] === 0x49) little = true;
  else if (b[start] === 0x4d && b[start + 1] === 0x4d) little = false;
  else return unreadable();
  if (u16(b, start + 2, little) !== 42) unreadable();

  const queue: number[] = [u32(b, start + 4, little)];
  const seen = new Set<number>();
  let entries = 0;

  while (queue.length > 0) {
    const offset = queue.shift() as number;
    if (offset === 0) continue; // no further IFD
    if (seen.has(offset)) unreadable();
    seen.add(offset);
    if (seen.size > MAX_IFDS) unreadable();

    const at = start + offset;
    if (offset < 8 || at + 2 > b.length) unreadable();
    const count = u16(b, at, little);
    entries += count;
    if (entries > MAX_ENTRIES) unreadable();
    if (at + 2 + count * 12 + 4 > b.length) unreadable();

    for (let n = 0; n < count; n++) {
      const e = at + 2 + n * 12;
      const tag = u16(b, e, little);
      if (tag === TAG_GPS_IFD) throw new HasLocation();
      if (tag === TAG_EXIF_IFD || tag === TAG_INTEROP_IFD) {
        queue.push(u32(b, e + 8, little));
      } else if (tag === TAG_SUB_IFDS) {
        const type = u16(b, e + 2, little);
        const total = u32(b, e + 4, little);
        if ((type !== 4 && type !== 13) || total === 0 || total > MAX_IFDS) unreadable();
        if (total === 1) queue.push(u32(b, e + 8, little));
        else {
          const list = start + u32(b, e + 8, little);
          for (let k = 0; k < total; k++) queue.push(u32(b, list + k * 4, little));
        }
      }
    }
    queue.push(u32(b, at + 2 + count * 12, little));
  }
}

/** An Exif block: "Exif\0\0" and then a TIFF stream, or the TIFF stream itself. */
function scanExifBlock(b: Uint8Array): void {
  if (b.length >= 6 && ascii(b, 0, "Exif") && b[4] === 0 && b[5] === 0) scanTiff(b, 6);
  else scanTiff(b, 0);
}

// XMP ------------------------------------------------------------------------------------------------

// Field names of the exif: namespace that start with GPS, whatever prefix the file gives it.
const GPS_FIELD = /GPS[A-Z][A-Za-z]/;

/** XMP is text. Dropping zero bytes makes UTF-16 files readable as plain letters. */
function textOf(b: Uint8Array): string {
  return Buffer.from(b.filter((x) => x !== 0)).toString("latin1");
}

function scanXmp(b: Uint8Array): void {
  if (GPS_FIELD.test(textOf(b))) throw new HasLocation();
}

// JPG ------------------------------------------------------------------------------------------------

const XMP_EXTENDED = "http://ns.adobe.com/xmp/extension/";

function isFrameMarker(m: number): boolean {
  return m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc;
}

function scanJpegApp1(data: Uint8Array, extended: Uint8Array[]): void {
  if (ascii(data, 0, "Exif")) {
    // Some readers accept any sixth byte, so a block that isn't written properly is refused.
    if (data[4] !== 0 || data[5] !== 0) unreadable();
    scanTiff(data, 6);
    return;
  }
  scanXmp(data); // standard XMP, or anything else in APP1
  if (ascii(data, 0, XMP_EXTENDED)) {
    // Name and NUL, a 32-byte GUID, total length and offset; then a slice of the XMP. A field name
    // can be cut between two slices, so the slices are also joined and read together at the end.
    extended.push(data.subarray(Math.min(data.length, XMP_EXTENDED.length + 1 + 32 + 8)));
  }
}

// IPTC fields that name a place: city, sublocation, state, country code and country.
const IPTC_PLACES = new Set([90, 92, 95, 100, 101]);

/** Photoshop's block. Safari writes a harmless one, so only the fields that name a place are refused. */
function scanJpegApp13(data: Uint8Array): void {
  for (let i = 0; i + 2 < data.length; i++) {
    if (data[i] === 0x1c && data[i + 1] === 2 && IPTC_PLACES.has(data[i + 2])) throw new HasLocation();
  }
}

function scanJpeg(b: Uint8Array): "trailing" | "clean" {
  const n = b.length;
  let exifBlocks = 0;
  const extended: Uint8Array[] = [];
  let i = 2;
  let sawFrame = false;
  let sawScan = false;

  for (;;) {
    if (i >= n || b[i] !== 0xff) unreadable();
    while (i < n && b[i] === 0xff) i++; // fill bytes
    if (i >= n) unreadable();
    const marker = b[i++];

    if (marker === 0x00 || marker === 0xd8) unreadable();
    if (marker === 0xd9) {
      // The real end of the image: found by walking the segments, not by searching for FFD9.
      if (!sawFrame || !sawScan) unreadable();
      if (extended.length > 0) {
        const joined = new Uint8Array(extended.reduce((sum, part) => sum + part.length, 0));
        let at = 0;
        for (const part of extended) {
          joined.set(part, at);
          at += part.length;
        }
        scanXmp(joined);
      }
      return i === n ? "clean" : "trailing";
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue; // no length

    const length = u16(b, i, false);
    if (length < 2 || i + length > n) unreadable();
    const data = b.subarray(i + 2, i + length);
    i += length;

    if (isFrameMarker(marker)) sawFrame = true;
    if (marker === 0xe1) {
      if (ascii(data, 0, "Exif") && ++exifBlocks > MAX_EXIF_BLOCKS) unreadable();
      scanJpegApp1(data, extended);
    } else if ((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe) {
      scanXmp(data); // a comment, or another program's block
      if (marker === 0xed) scanJpegApp13(data);
    }
    if (marker === 0xda) {
      if (!sawFrame) unreadable();
      sawScan = true;
      // Scan data: FF00 is a stuffed byte and FFD0-FFD7 are restart markers. Any other marker ends
      // it, and a progressive file then carries on with more tables and scans.
      for (;;) {
        if (i >= n) unreadable();
        if (b[i] !== 0xff) {
          i++;
          continue;
        }
        let j = i + 1;
        while (j < n && b[j] === 0xff) j++;
        if (j >= n) unreadable();
        const next = b[j];
        if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) {
          i = j + 1;
          continue;
        }
        i = j - 1;
        break;
      }
    }
  }
}

// PNG ------------------------------------------------------------------------------------------------

const MAX_INFLATED_EACH = 8 * 1024 * 1024;
const MAX_INFLATED_TOTAL = 16 * 1024 * 1024;
/** Unpacking even an empty chunk takes time, and a 10 MB file could hold 400,000 of them. */
const MAX_TEXT_CHUNKS = 50;
// Every chunk of the PNG standard, its extensions and animated PNG. One we don't know could hold anything.
const PNG_CHUNKS = new Set(
  (
    "IHDR PLTE IDAT IEND tRNS cHRM gAMA iCCP sBIT sRGB cICP mDCV cLLI bKGD hIST pHYs sPLT eXIf tEXt zTXt iTXt " +
    "tIME oFFs sCAL acTL fcTL fdAT"
  ).split(" "),
);

function inflate(data: Uint8Array, budget: { left: number }): Uint8Array {
  try {
    const out = inflateSync(data, { maxOutputLength: Math.max(1, Math.min(MAX_INFLATED_EACH, budget.left)) });
    budget.left -= out.length;
    return out;
  } catch {
    // Damaged data, or more than we allow: a decompression bomb ends here.
    return unreadable();
  }
}

function nul(b: Uint8Array, from: number): number {
  const at = b.indexOf(0, from);
  return at < 0 ? unreadable() : at;
}

/** ImageMagick keeps Exif and XMP as hex text in a chunk called "Raw profile type ...". */
function scanRawProfile(text: Uint8Array): void {
  const lines = Buffer.from(text)
    .toString("latin1")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 3) unreadable();
  const name = lines[0].toLowerCase();
  const declared = Number(lines[1]);
  const hex = lines.slice(2).join("").replace(/\s+/g, "");
  if (!Number.isInteger(declared) || !/^(?:[0-9a-fA-F]{2})*$/.test(hex)) unreadable();
  const bytes = Uint8Array.from(Buffer.from(hex, "hex"));
  if (bytes.length !== declared) unreadable();

  scanXmp(bytes);
  const tiff = ascii(bytes, 0, "Exif") || ascii(bytes, 0, "II") || ascii(bytes, 0, "MM");
  if (tiff) scanExifBlock(bytes);
  else if (name === "exif" || name === "app1") unreadable();
}

function scanPngText(type: string, data: Uint8Array, budget: { left: number }): void {
  const keywordEnd = nul(data, 0);
  if (keywordEnd < 1 || keywordEnd > 79) unreadable();
  const keyword = Buffer.from(data.subarray(0, keywordEnd)).toString("latin1").toLowerCase();
  let body: Uint8Array;

  if (type === "tEXt") {
    body = data.subarray(keywordEnd + 1);
  } else if (type === "zTXt") {
    if (data[keywordEnd + 1] !== 0) unreadable();
    body = inflate(data.subarray(keywordEnd + 2), budget);
  } else {
    // iTXt: keyword, flag, method, language, translated keyword, text.
    const flag = data[keywordEnd + 1];
    const method = data[keywordEnd + 2];
    if (keywordEnd + 3 > data.length || (flag !== 0 && flag !== 1) || (flag === 1 && method !== 0)) unreadable();
    const languageEnd = nul(data, keywordEnd + 3);
    const translatedEnd = nul(data, languageEnd + 1);
    const text = data.subarray(translatedEnd + 1);
    body = flag === 1 ? inflate(text, budget) : text;
  }

  if (keyword.startsWith("raw profile type")) scanRawProfile(body);
  else scanXmp(body);
}

function scanPng(b: Uint8Array): "trailing" | "clean" {
  const n = b.length;
  const budget = { left: MAX_INFLATED_TOTAL };
  let i = 8;
  let first = true;
  let sawData = false;
  let exifBlocks = 0;
  let textChunks = 0;

  for (;;) {
    const length = u32(b, i, false);
    if (length > 0x7fffffff || i + 12 + length > n) unreadable();
    const type = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
    if (!PNG_CHUNKS.has(type)) unreadable();
    const data = b.subarray(i + 8, i + 8 + length);
    i += 12 + length;

    if (first && (type !== "IHDR" || length !== 13)) unreadable();
    first = false;
    if (type === "IDAT") sawData = true;
    else if (type === "eXIf") {
      if (++exifBlocks > MAX_EXIF_BLOCKS) unreadable();
      scanExifBlock(data);
    } else if (type === "tEXt" || type === "zTXt" || type === "iTXt") {
      if (++textChunks > MAX_TEXT_CHUNKS) unreadable();
      scanPngText(type, data, budget);
    } else if (type === "IEND") {
      if (length !== 0 || !sawData) unreadable();
      return i === n ? "clean" : "trailing";
    }
  }
}

// The whole check on bytes ---------------------------------------------------------------------------

/** "photo_location" for location data or bytes after the image; "file_type" if it cannot be read. */
export function scanForLocation(bytes: Uint8Array, mime: FileMime): "ok" | "photo_location" | "file_type" {
  if (mime === "application/pdf") return "ok";
  try {
    const rest = mime === "image/jpeg" ? scanJpeg(bytes) : scanPng(bytes);
    return rest === "clean" ? "ok" : "photo_location";
  } catch (error) {
    if (error instanceof HasLocation) return "photo_location";
    // Unreadable, or anything unexpected: never let a file through because the scan broke.
    return "file_type";
  }
}

/** Type, then location. `storedMime` is what Storage recorded; `pdfOnly` is for a homework. */
export function checkBytes(
  bytes: Uint8Array,
  options: { storedMime: string | null | undefined; allowed: readonly FileMime[]; pdfOnly: boolean },
): BytesResult {
  const mime = sniffMime(bytes);
  if (!mime || !options.allowed.includes(mime)) return { ok: false, code: "file_type" };
  if (options.pdfOnly && mime !== "application/pdf") return { ok: false, code: "file_type" };
  // Exactly the type: with more after a ";", a browser could read the file as something else.
  if (options.storedMime !== mime) return { ok: false, code: "file_type" };
  const location = scanForLocation(bytes, mime);
  if (location !== "ok") return { ok: false, code: location };
  return { ok: true, mime };
}

// The stored object ----------------------------------------------------------------------------------

export type StoredCheck =
  | { ok: true; objectId: string; mime: FileMime; size: number }
  | { ok: false; code: CheckCode | ObjectCode };

type Storage = Pick<ReturnType<typeof createAdminClient>, "storage">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Reads a stream that should give exactly `size` bytes. Stops, with null, as soon as it gives more. */
async function readExactly(stream: ReadableStream<Uint8Array>, size: number): Promise<Uint8Array | null> {
  const bytes = new Uint8Array(size);
  const reader = stream.getReader();
  let at = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return at === size ? bytes : null;
      if (at + value.length > size) {
        await reader.cancel();
        return null;
      }
      bytes.set(value, at);
      at += value.length;
    }
  } catch {
    return null;
  }
}

/**
 * Reads the object's id first, with its details in the same call, then the content. The caller passes
 * only a bucket and path it has already tied to the user, where no upload link can reach (keepUpload).
 */
export async function checkStoredFile(
  admin: Storage,
  options: { bucket: string; path: string; allowed: readonly FileMime[]; maxBytes: number; pdfOnly: boolean },
): Promise<StoredCheck> {
  const files = admin.storage.from(options.bucket);

  const info = await files.info(options.path);
  if (info.error || !info.data) return { ok: false, code: "file_missing" };
  const { id, size, cacheControl, contentType, contentEncoding } = info.data;
  if (typeof id !== "string" || !UUID.test(id) || typeof size !== "number" || size <= 0) {
    return { ok: false, code: "file_changed" };
  }

  if (size > options.maxBytes) return { ok: false, code: "file_too_large" };
  if (!cacheControlAllowed(cacheControl)) return { ok: false, code: "cache_time" };

  // A packed file is unpacked as it is read, so a small one could fill the memory.
  if (contentEncoding) return { ok: false, code: "file_type" };

  const content = await files.download(options.path).asStream();
  if (content.error || !content.data) return { ok: false, code: "file_missing" };
  const bytes = await readExactly(content.data, size);
  if (!bytes) return { ok: false, code: "file_changed" };

  const result = checkBytes(bytes, { storedMime: contentType, allowed: options.allowed, pdfOnly: options.pdfOnly });
  if (!result.ok) return result;
  return { ok: true, objectId: id, mime: result.mime, size };
}
