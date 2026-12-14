// @vitest-environment node
import { deflateSync } from "node:zlib";

import { expect, test, vi } from "vitest";

import type { FileMime } from "@/lib/contracts/files";

import {
  bytes,
  chunk,
  exe,
  exifBlock,
  GPS_POINTER,
  itxt,
  jpeg,
  pdf,
  plainTiff,
  png,
  rawProfile,
  tiff,
  xmpPacket,
  ztxt,
} from "./test-bytes";

vi.mock("server-only", () => ({}));

const { cacheControlAllowed, checkBytes, checkStoredFile, scanForLocation, sniffMime } = await import("./check");

const ALL: FileMime[] = ["application/pdf", "image/jpeg", "image/png"];
const JPG = "image/jpeg";
const PNG = "image/png";
const PDF = "application/pdf";

const scanJpg = (b: Uint8Array) => scanForLocation(b, JPG);
const scanPng = (b: Uint8Array) => scanForLocation(b, PNG);
const withExif = (t: number[]) => jpeg({ app1: [exifBlock(t)] });

// Type from the first bytes --------------------------------------------------------------------------

test("the type comes from the first bytes only", () => {
  expect(sniffMime(pdf())).toBe(PDF);
  expect(sniffMime(jpeg())).toBe(JPG);
  expect(sniffMime(png())).toBe(PNG);
  expect(sniffMime(exe())).toBeNull();
  expect(sniffMime(bytes("%PDF"))).toBeNull(); // the dash is part of the signature
  expect(sniffMime(bytes([0xff, 0xd8]))).toBeNull();
  expect(sniffMime(new Uint8Array())).toBeNull();
});

test("a disguised .exe is refused whatever it says it is", () => {
  for (const stored of [PDF, JPG, PNG, "application/octet-stream"]) {
    expect(checkBytes(exe(), { storedMime: stored, allowed: ALL, pdfOnly: false })).toEqual({ ok: false, code: "file_type" });
  }
  expect(checkBytes(exe(), { storedMime: PDF, allowed: ALL, pdfOnly: true })).toEqual({ ok: false, code: "file_type" });
});

test("the type must be allowed, match the stored type, and be a PDF for a homework", () => {
  expect(checkBytes(pdf(), { storedMime: PDF, allowed: ALL, pdfOnly: true })).toEqual({ ok: true, mime: PDF });
  expect(checkBytes(jpeg(), { storedMime: JPG, allowed: ALL, pdfOnly: false })).toEqual({ ok: true, mime: JPG });
  expect(checkBytes(png(), { storedMime: PNG, allowed: ALL, pdfOnly: false })).toEqual({ ok: true, mime: PNG });
  // more than the type: a browser could take the last one
  for (const stored of ["application/pdf; a=b, text/html", "application/pdf;charset=utf-8", "Application/PDF"]) {
    expect(checkBytes(pdf(), { storedMime: stored, allowed: ALL, pdfOnly: true }), stored).toMatchObject({ code: "file_type" });
  }
  // a stated type that does not match the bytes
  expect(checkBytes(jpeg(), { storedMime: PNG, allowed: ALL, pdfOnly: false })).toMatchObject({ code: "file_type" });
  expect(checkBytes(pdf(), { storedMime: JPG, allowed: ALL, pdfOnly: false })).toMatchObject({ code: "file_type" });
  expect(checkBytes(pdf(), { storedMime: undefined, allowed: ALL, pdfOnly: false })).toMatchObject({ code: "file_type" });
  // a type the school has not allowed
  expect(checkBytes(png(), { storedMime: PNG, allowed: [PDF, JPG], pdfOnly: false })).toMatchObject({ code: "file_type" });
  // a homework is a PDF
  expect(checkBytes(jpeg(), { storedMime: JPG, allowed: ALL, pdfOnly: true })).toMatchObject({ code: "file_type" });
});

// Cache time -----------------------------------------------------------------------------------------

test("cache time: only no-cache, no-store, or one max-age of 60 or less", () => {
  for (const ok of ["no-cache", "no-store", "max-age=0", "max-age=60", "max-age=1", " Max-Age=30 ", "NO-CACHE"]) {
    expect(cacheControlAllowed(ok), ok).toBe(true);
  }
  for (const bad of [
    null,
    undefined,
    "", "0", "max-age = 0", "max-age=\"0\"",
    "max-age=61",
    "max-age=3600",
    "max-age=",
    "max-age=-1",
    "max-age=0, max-age=0",
    "public, max-age=0",
    "no-cache, max-age=3600",
    "max-age=0, s-maxage=3600",
    "private",
    "immutable",
    "max-age=600000000",
  ]) {
    expect(cacheControlAllowed(bad), String(bad)).toBe(false);
  }
});

// Location: JPG --------------------------------------------------------------------------------------

test("a JPG with no EXIF, or with EXIF but no GPS, passes", () => {
  expect(scanJpg(jpeg())).toBe("ok");
  expect(scanJpg(withExif(plainTiff(true)))).toBe("ok");
  expect(scanJpg(withExif(plainTiff(false)))).toBe("ok");
});

test("a photo with GPS data is rejected (little- and big-endian EXIF)", () => {
  for (const little of [true, false]) {
    const t = tiff({ little, ifds: [{ entries: [{ tag: 0x010f, type: 2, count: 4, value: 0 }, GPS_POINTER] }] });
    const file = withExif(t);
    expect(checkBytes(file, { storedMime: JPG, allowed: ALL, pdfOnly: false })).toEqual({ ok: false, code: "photo_location" });
  }
});

test("GPS in IFD1, in the Exif IFD chain, and in a SubIFD is found", () => {
  const inIfd1 = tiff({ ifds: [{ entries: [{ tag: 0x010f }], next: 1 }, { entries: [GPS_POINTER] }] });
  expect(scanJpg(withExif(inIfd1))).toBe("photo_location");

  const inExifIfd = tiff({
    little: false,
    ifds: [{ entries: [{ tag: 0x8769, value: { ifd: 1 } }] }, { entries: [{ tag: 0xa005, value: { ifd: 2 } }] }, { entries: [GPS_POINTER] }],
  });
  expect(scanJpg(withExif(inExifIfd))).toBe("photo_location");

  const inSubIfd = tiff({ ifds: [{ entries: [{ tag: 0x014a, type: 4, count: 1, value: { ifd: 1 } }] }, { entries: [GPS_POINTER] }] });
  expect(scanJpg(withExif(inSubIfd))).toBe("photo_location");
});

test("a JPG with an embedded thumbnail and no GPS passes, even though the thumbnail ends in FFD9", () => {
  const thumbnail = [0xff, 0xd8, 0xff, 0xdb, 0x00, 0x04, 0x00, 0x00, 0xff, 0xd9];
  const t = tiff({
    ifds: [
      { entries: [{ tag: 0x010f }], next: 1 },
      { entries: [{ tag: 0x0201, value: 0 }, { tag: 0x0202, value: thumbnail.length }] },
    ],
    tail: thumbnail,
  });
  expect(scanJpg(withExif(t))).toBe("ok");
});

test("a progressive JPG with several scans, stuffing, restarts and fill bytes passes", () => {
  expect(scanJpg(jpeg({ progressive: true }))).toBe("ok");
  expect(scanJpg(jpeg({ progressive: true, app1: [exifBlock(plainTiff())] }))).toBe("ok");
});

test("bytes after the end of a JPG are refused, as location", () => {
  expect(scanJpg(jpeg({ trailing: [0x00] }))).toBe("photo_location");
  expect(scanJpg(jpeg({ trailing: [...bytes("....ftypmp42"), 1, 2, 3] }))).toBe("photo_location");
  // a second picture after the first, as in some phone files
  expect(scanJpg(jpeg({ trailing: [...jpeg()] }))).toBe("photo_location");
});

test("GPS fields in XMP are found, with any prefix and in UTF-16", () => {
  const gps = xmpPacket('<rdf:Description exif:GPSLatitude="12,30.1N" exif:GPSLongitude="77,35.2E"/>');
  expect(scanJpg(jpeg({ app1: [gps] }))).toBe("photo_location");
  expect(scanJpg(jpeg({ app1: [xmpPacket("<ns:GPSAltitude>3</ns:GPSAltitude>")] }))).toBe("photo_location");
  const utf16 = bytes("http://ns.adobe.com/xap/1.0/\0", [0xff, 0xfe], ...[..."exif:GPSLatitude"].map((c) => [c.charCodeAt(0), 0]));
  expect(scanJpg(jpeg({ app1: [utf16] }))).toBe("photo_location");
  // XMP with no GPS is fine
  expect(scanJpg(jpeg({ app1: [xmpPacket("<dc:title>Maths page 3</dc:title><exif:ColorSpace>1</exif:ColorSpace>")] }))).toBe("ok");
});

test("GPS fields in extended XMP are found, even when split between two parts", () => {
  const part = (text: string, offset: number) =>
    bytes("http://ns.adobe.com/xmp/extension/\0", "A".repeat(32), [0, 0, 0, 20], [0, 0, 0, offset], text);
  expect(scanJpg(jpeg({ app1: [part('exif:GPSLatitude="1"', 0)] }))).toBe("photo_location");
  expect(scanJpg(jpeg({ app1: [part("<exif:GPSLat", 0), part("itude>1</exif:GPSLatitude>", 12)] }))).toBe("photo_location");
  expect(scanJpg(jpeg({ app1: [part("<dc:title>x</dc:title>", 0)] }))).toBe("ok");
});

test("other JPG blocks pass, unless they name a place", () => {
  const photoshop = (...fields: number[][]) => bytes("Photoshop 3.0\0", "8BIM", [4, 4, 0, 0, 0, 0, 0, 20], ...fields);
  const app13 = (data: Uint8Array) => jpeg({ segments: [[0xed, data]] });
  // What browsers write themselves: JFIF, a colour profile, and Safari's Photoshop block.
  expect(scanJpg(jpeg({ segments: [[0xe0, bytes("JFIF\0", [1, 1])], [0xe2, bytes("ICC_PROFILE\0", [1, 1, 9])]] }))).toBe("ok");
  expect(scanJpg(app13(photoshop([0x1c, 2, 0, 0, 2, 0, 2])))).toBe("ok");
  // City and country
  expect(scanJpg(app13(photoshop([0x1c, 2, 90, 0, 1, 65])))).toBe("photo_location");
  expect(scanJpg(app13(photoshop([0x1c, 2, 0, 0, 2, 0, 2], [0x1c, 2, 101, 0, 1, 65])))).toBe("photo_location");
  // GPS fields in a comment or another program's block
  expect(scanJpg(jpeg({ segments: [[0xfe, bytes("GPSLatitude=1")]] }))).toBe("photo_location");
  expect(scanJpg(jpeg({ segments: [[0xe5, bytes("exif:GPSLongitude")]] }))).toBe("photo_location");
});

test("an Exif block written oddly, or too many of them, is refused", () => {
  const gps = tiff({ ifds: [{ entries: [GPS_POINTER] }] });
  expect(scanJpg(jpeg({ app1: [bytes("Exif\0", [1], gps)] }))).toBe("file_type");
  expect(scanJpg(jpeg({ app1: [bytes("Exif", [1, 0], gps)] }))).toBe("file_type");
  expect(scanJpg(jpeg({ app1: Array.from({ length: 4 }, () => exifBlock(plainTiff())) }))).toBe("ok");
  expect(scanJpg(jpeg({ app1: Array.from({ length: 5 }, () => exifBlock(plainTiff())) }))).toBe("file_type");
});

test("a JPG that cannot be read is refused as file_type", () => {
  const whole = withExif(plainTiff());
  // every cut of the file, one byte at a time, is either unreadable or never passes
  for (let end = 3; end < whole.length; end++) {
    expect(scanJpg(whole.subarray(0, end)), `cut at ${end}`).toBe("file_type");
  }
  expect(scanJpg(bytes([0xff, 0xd8, 0xff]))).toBe("file_type");
  expect(scanJpg(bytes([0xff, 0xd8, 0xff, 0xd9]))).toBe("file_type"); // no frame and no scan
  expect(scanJpg(bytes([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff, 1, 2]))).toBe("file_type"); // length past the end
  expect(scanJpg(bytes([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x01]))).toBe("file_type"); // length below 2
  expect(scanJpg(bytes([0xff, 0xd8, 0x12, 0x34]))).toBe("file_type"); // no marker
  expect(scanJpg(jpeg({ app1: [exifBlock([0x49, 0x49, 42, 0, 0xff, 0xff, 0xff, 0x7f])] }))).toBe("file_type"); // IFD0 out of range
  expect(scanJpg(jpeg({ app1: [bytes("Exif\0\0", "not a tiff stream")] }))).toBe("file_type");
});

test("looping IFD offsets end the scan, and are refused", () => {
  const self = tiff({ ifds: [{ entries: [{ tag: 0x010f }], next: 0 }] });
  expect(scanJpg(withExif(self))).toBe("file_type");
  const pair = tiff({ ifds: [{ entries: [], next: 1 }, { entries: [], next: 0 }] });
  expect(scanJpg(withExif(pair))).toBe("file_type");
  const viaExifPointer = tiff({ ifds: [{ entries: [{ tag: 0x8769, value: { ifd: 0 } }] }] });
  expect(scanJpg(withExif(viaExifPointer))).toBe("file_type");
});

test("a very long chain of IFDs is refused instead of followed", () => {
  const ifds = Array.from({ length: 200 }, (_, i) => ({ entries: [], next: i + 1 < 200 ? i + 1 : null }));
  expect(scanJpg(withExif(tiff({ ifds })))).toBe("file_type");
});

// Location: PNG --------------------------------------------------------------------------------------

test("a PNG with no metadata, or EXIF without GPS, passes", () => {
  expect(scanPng(png())).toBe("ok");
  expect(scanPng(png({ chunks: [chunk("eXIf", plainTiff())] }))).toBe("ok");
  expect(scanPng(png({ chunks: [chunk("eXIf", exifBlock(plainTiff(false)))] }))).toBe("ok");
  expect(scanPng(png({ chunks: [chunk("tEXt", bytes("Title\0A drawing"))] }))).toBe("ok");
});

test("a PNG with GPS in eXIf is refused, in either byte order", () => {
  for (const little of [true, false]) {
    const t = tiff({ little, ifds: [{ entries: [GPS_POINTER] }] });
    expect(scanPng(png({ chunks: [chunk("eXIf", t)] }))).toBe("photo_location");
  }
});

test("GPS in PNG text chunks is found: iTXt, compressed iTXt, zTXt", () => {
  const xmp = '<x:xmpmeta><rdf:Description exif:GPSLatitude="1"/></x:xmpmeta>';
  expect(scanPng(png({ chunks: [itxt("XML:com.adobe.xmp", xmp)] }))).toBe("photo_location");
  expect(scanPng(png({ chunks: [itxt("XML:com.adobe.xmp", xmp, true)] }))).toBe("photo_location");
  expect(scanPng(png({ chunks: [ztxt("XML:com.adobe.xmp", xmp)] }))).toBe("photo_location");
  expect(scanPng(png({ chunks: [itxt("XML:com.adobe.xmp", "<x:xmpmeta><dc:title>x</dc:title></x:xmpmeta>", true)] }))).toBe("ok");
});

test("raw-profile text chunks that carry EXIF or XMP are read", () => {
  const withGps = exifBlock(tiff({ ifds: [{ entries: [GPS_POINTER] }] }));
  const text = (keyword: string, body: string) => chunk("tEXt", bytes(keyword, "\0", body));
  expect(scanPng(png({ chunks: [text("Raw profile type exif", rawProfile("exif", withGps))] }))).toBe("photo_location");
  expect(scanPng(png({ chunks: [ztxt("Raw profile type APP1", rawProfile("APP1", withGps))] }))).toBe("photo_location");
  expect(scanPng(png({ chunks: [text("Raw profile type xmp", rawProfile("xmp", xmpPacket('<a exif:GPSLatitude="1"/>')))] }))).toBe("photo_location");
  const plain = exifBlock(plainTiff());
  expect(scanPng(png({ chunks: [text("Raw profile type exif", rawProfile("exif", plain))] }))).toBe("ok");
  // hex that does not decode, or a length that does not match
  expect(scanPng(png({ chunks: [text("Raw profile type exif", "\nexif\n       4\nzzzz\n")] }))).toBe("file_type");
  expect(scanPng(png({ chunks: [text("Raw profile type exif", "\nexif\n       9\n00ff\n")] }))).toBe("file_type");
});

test("a decompression bomb is refused, not inflated", () => {
  const bomb = deflateSync(Buffer.alloc(40 * 1024 * 1024));
  expect(bomb.length).toBeLessThan(200_000);
  expect(scanPng(png({ chunks: [chunk("zTXt", [...bytes("Comment\0"), 0, ...bomb])] }))).toBe("file_type");
  expect(scanPng(png({ chunks: [chunk("iTXt", [...bytes("Comment\0"), 1, 0, 0, 0, ...bomb])] }))).toBe("file_type");
});

test("a PNG with very many small chunks is refused at once, and so is a chunk we do not know", () => {
  const small = ztxt("a", "");
  expect(scanPng(png({ chunks: Array.from({ length: 50 }, () => small) }))).toBe("ok");
  expect(scanPng(png({ chunks: Array.from({ length: 51 }, () => small) }))).toBe("file_type");
  expect(scanPng(png({ chunks: Array.from({ length: 5 }, () => chunk("eXIf", plainTiff())) }))).toBe("file_type");
  expect(scanPng(png({ chunks: [chunk("zxIf", bytes("GPSLatitude"))] }))).toBe("file_type");
});

test("bytes after IEND are refused, as location", () => {
  expect(scanPng(png({ trailing: [0] }))).toBe("photo_location");
  expect(scanPng(png({ trailing: [...bytes("....ftypmp42"), 1, 2, 3] }))).toBe("photo_location");
});

test("a PNG that cannot be read is refused as file_type", () => {
  const whole = png({ chunks: [chunk("eXIf", plainTiff())] });
  for (let end = 8; end < whole.length; end++) {
    expect(scanPng(whole.subarray(0, end)), `cut at ${end}`).toBe("file_type");
  }
  expect(scanPng(png({ end: false }))).toBe("file_type");
  const badLength = Uint8Array.from([...png().subarray(0, 8), 0x7f, 0xff, 0xff, 0xff, ...bytes("IHDR")]);
  expect(scanPng(badLength)).toBe("file_type");
  const noHeader = Uint8Array.from([...png().subarray(0, 8), ...chunk("IDAT", [1]), ...chunk("IEND")]);
  expect(scanPng(noHeader)).toBe("file_type");
  expect(scanPng(png({ chunks: [chunk("eXIf", [1, 2, 3])] }))).toBe("file_type");
  expect(scanPng(png({ chunks: [chunk("tEXt", bytes("no end of keyword"))] }))).toBe("file_type");
  expect(scanPng(png({ chunks: [chunk("zTXt", [...bytes("k\0"), 0, 1, 2, 3])] }))).toBe("file_type");
});

test("a PDF is not scanned for location", () => {
  expect(scanForLocation(pdf(), PDF)).toBe("ok");
});

// The stored object ----------------------------------------------------------------------------------

const OBJECT_ID = "11111111-2222-4333-8444-555555555555";

function storage(options: { info?: Record<string, unknown> | null; file?: Uint8Array<ArrayBuffer>; parts?: Uint8Array[] }) {
  const calls: string[] = [];
  const file = options.file ?? jpeg();
  const info =
    options.info === null
      ? { data: null, error: { message: "gone" } }
      : { data: { id: OBJECT_ID, size: file.length, cacheControl: "max-age=0", contentType: JPG, ...options.info }, error: null };
  const admin = {
    storage: {
      from: () => ({
        info: async () => {
          calls.push("info");
          return info;
        },
        download: () => ({
          asStream: async () => {
            calls.push("download");
            const parts = [...(options.parts ?? [file])];
            const data = new ReadableStream<Uint8Array>(
              {
                pull(controller) {
                  const part = parts.shift();
                  if (!part) return controller.close();
                  calls.push("part");
                  controller.enqueue(part);
                },
              },
              { highWaterMark: 0 },
            );
            return { data, error: null };
          },
        }),
      }),
    },
  };
  return { admin: admin as never, calls };
}

const run = (admin: never, extra: Partial<Parameters<typeof checkStoredFile>[1]> = {}) =>
  checkStoredFile(admin, { bucket: "submission-files", path: "p", allowed: ALL, maxBytes: 1_000_000, pdfOnly: false, ...extra });

test("a good file passes, with the id read first and the real size", async () => {
  const { admin, calls } = storage({});
  const result = await run(admin);
  expect(result).toEqual({ ok: true, objectId: OBJECT_ID, mime: JPG, size: jpeg().length });
  expect(calls).toEqual(["info", "download", "part"]);
});

test("too large is refused before anything is downloaded", async () => {
  const { admin, calls } = storage({ info: { size: 2_000_000 } });
  expect(await run(admin)).toEqual({ ok: false, code: "file_too_large" });
  expect(calls).toEqual(["info"]);
});

test("a long cache time is refused before anything is downloaded", async () => {
  for (const cacheControl of ["max-age=3600", undefined, "public, max-age=0"]) {
    const { admin, calls } = storage({ info: { cacheControl } });
    expect(await run(admin)).toEqual({ ok: false, code: "cache_time" });
    expect(calls).toEqual(["info"]);
  }
});

test("a packed file is refused before anything is downloaded", async () => {
  const { admin, calls } = storage({ info: { contentEncoding: "gzip" } });
  expect(await run(admin)).toEqual({ ok: false, code: "file_type" });
  expect(calls).toEqual(["info"]);
  expect((await run(storage({ info: { contentEncoding: null } }).admin)).ok).toBe(true);
});

test("a download that gives more than the recorded size is stopped, not collected", async () => {
  const half = new Uint8Array(600);
  const { admin, calls } = storage({ info: { size: 1000 }, parts: Array.from({ length: 1000 }, () => half) });
  expect(await run(admin)).toEqual({ ok: false, code: "file_changed" });
  expect(calls.filter((c) => c === "part")).toHaveLength(2);
});

test("the stored type must match the bytes", async () => {
  const { admin } = storage({ info: { contentType: PNG } });
  expect(await run(admin)).toEqual({ ok: false, code: "file_type" });
  const disguised = storage({ file: exe(), info: { contentType: PDF } });
  expect(await run(disguised.admin)).toEqual({ ok: false, code: "file_type" });
});

test("a photo with GPS data is rejected from storage", async () => {
  const file = withExif(tiff({ ifds: [{ entries: [GPS_POINTER] }] }));
  const { admin } = storage({ file });
  expect(await run(admin)).toEqual({ ok: false, code: "photo_location" });
});

test("a missing object, or a downloaded length that differs from the record, is refused", async () => {
  expect(await run(storage({ info: null }).admin)).toEqual({ ok: false, code: "file_missing" });
  expect(await run(storage({ parts: [jpeg().subarray(0, 10)] }).admin)).toEqual({ ok: false, code: "file_changed" });
  expect(await run(storage({ info: { id: "not-a-uuid" } }).admin)).toEqual({ ok: false, code: "file_changed" });
  expect(await run(storage({ info: { size: 0 } }).admin)).toEqual({ ok: false, code: "file_changed" });
});
