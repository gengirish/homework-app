import { deflateSync } from "node:zlib";

/** Small byte fixtures for the file check tests. No binary files and no real photos. */

export const bytes = (...parts: (number[] | Uint8Array | string)[]): Uint8Array<ArrayBuffer> => {
  const out: number[] = [];
  for (const part of parts) {
    if (typeof part === "string") for (const ch of part) out.push(ch.charCodeAt(0));
    else out.push(...part);
  }
  return Uint8Array.from(out);
};

const u16be = (n: number) => [(n >> 8) & 255, n & 255];
const u32be = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];

// TIFF / Exif ------------------------------------------------------------------------------------

export type Entry = { tag: number; type?: number; count?: number; value?: number | { ifd: number } };
export type Ifd = { entries: Entry[]; next?: number | null };

/**
 * A TIFF stream: IFDs laid out one after another. An entry value of `{ ifd: n }` points to IFD n,
 * and `next` is the index of the following IFD. `tail` is extra bytes after the last IFD.
 */
export function tiff(options: { little?: boolean; ifds: Ifd[]; tail?: number[] }): number[] {
  const little = options.little ?? true;
  const u16 = (n: number) => (little ? [n & 255, (n >> 8) & 255] : u16be(n));
  const u32 = (n: number) => (little ? u32be(n).reverse() : u32be(n));
  const sizes = options.ifds.map((ifd) => 2 + ifd.entries.length * 12 + 4);
  const offsets = sizes.map((_, i) => 8 + sizes.slice(0, i).reduce((a, b) => a + b, 0));
  const out: number[] = [...(little ? [0x49, 0x49] : [0x4d, 0x4d]), ...u16(42), ...u32(offsets[0])];
  for (const ifd of options.ifds) {
    out.push(...u16(ifd.entries.length));
    for (const e of ifd.entries) {
      const value = typeof e.value === "object" ? offsets[e.value.ifd] : (e.value ?? 0);
      out.push(...u16(e.tag), ...u16(e.type ?? 4), ...u32(e.count ?? 1), ...u32(value));
    }
    out.push(...u32(ifd.next == null ? 0 : offsets[ifd.next]));
  }
  return [...out, ...(options.tail ?? [])];
}

export const GPS_POINTER: Entry = { tag: 0x8825, type: 4, count: 1, value: 8 };
export const exifBlock = (tiffBytes: number[]) => bytes("Exif\0\0", tiffBytes);

/** An Exif block with no location: make and an Exif IFD pointing to an ordinary entry. */
export const plainTiff = (little = true) =>
  tiff({
    little,
    ifds: [
      { entries: [{ tag: 0x010f, type: 2, count: 4, value: 0 }, { tag: 0x8769, value: { ifd: 1 } }] },
      { entries: [{ tag: 0x9003, type: 2, count: 20, value: 0 }] },
    ],
  });

// JPG -----------------------------------------------------------------------------------------------

const segment = (marker: number, data: number[] | Uint8Array) => [0xff, marker, ...u16be(data.length + 2), ...data];
const SOF0 = [8, 0, 1, 0, 1, 1, 1, 0x11, 0];
const SOS = [1, 1, 0, 0, 63, 0];
/** Scan data with a stuffed FF00, a restart marker and a lone byte, but no marker that ends it. */
const SCAN = [0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56];

export function jpeg(
  options: {
    app1?: (number[] | Uint8Array)[];
    /** Other segments, as [marker, data]. */
    segments?: [number, number[] | Uint8Array][];
    progressive?: boolean;
    trailing?: number[];
  } = {},
) {
  const out: number[] = [0xff, 0xd8];
  for (const [marker, data] of options.segments ?? []) out.push(...segment(marker, data));
  for (const data of options.app1 ?? []) out.push(...segment(0xe1, data));
  out.push(...segment(options.progressive ? 0xc2 : 0xc0, SOF0));
  out.push(...segment(0xda, SOS), ...SCAN);
  if (options.progressive) {
    out.push(...segment(0xc4, [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5]));
    out.push(...segment(0xda, SOS), ...SCAN, 0xff, 0xff, 0x00);
  }
  out.push(0xff, 0xd9, ...(options.trailing ?? []));
  return Uint8Array.from(out);
}

export const xmpPacket = (body: string) => bytes("http://ns.adobe.com/xap/1.0/\0", `<x:xmpmeta xmlns:x="adobe:ns:meta/">${body}</x:xmpmeta>`);

// PNG -----------------------------------------------------------------------------------------------

export const chunk = (type: string, data: number[] | Uint8Array = []) => [
  ...u32be(data.length),
  ...bytes(type),
  ...data,
  0,
  0,
  0,
  0, // the CRC is not checked
];
const IHDR = chunk("IHDR", [0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0]);
const IDAT = chunk("IDAT", [0x78, 0x9c, 0x63, 0, 0, 0, 1, 0, 1]);

export function png(options: { chunks?: number[][]; trailing?: number[]; end?: boolean } = {}) {
  return Uint8Array.from([
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    ...IHDR,
    ...(options.chunks ?? []).flat(),
    ...IDAT,
    ...(options.end === false ? [] : chunk("IEND")),
    ...(options.trailing ?? []),
  ]);
}

export const itxt = (keyword: string, text: string, compressed = false) =>
  chunk("iTXt", [
    ...bytes(keyword, "\0"),
    compressed ? 1 : 0,
    0,
    0, // empty language
    0, // empty translated keyword
    ...(compressed ? deflateSync(Buffer.from(text)) : bytes(text)),
  ]);
export const ztxt = (keyword: string, text: string) =>
  chunk("zTXt", [...bytes(keyword, "\0"), 0, ...deflateSync(Buffer.from(text))]);
export const rawProfile = (name: string, data: Uint8Array) =>
  `\n${name}\n${String(data.length).padStart(8)}\n${Buffer.from(data).toString("hex")}\n`;

// Other files -------------------------------------------------------------------------------------

export const pdf = () => bytes("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");
/** A Windows program: starts "MZ". */
export const exe = () => bytes([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00], "This program cannot be run in DOS mode.");
