// Draws the app icons (an open book on the accent colour) with no dependencies.
// Run: node scripts/make-icons.mjs   The PNG files it writes are committed; this is only for redrawing them.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const ACCENT = [0x1d, 0x4e, 0xd8];
const WHITE = [255, 255, 255];

// Two pages, 100 x 100 grid, centred. Everything sits inside the middle 60% so a round mask never cuts it.
const PAGES = [
  [[48, 37], [29, 31], [29, 67], [48, 73]],
  [[52, 37], [71, 31], [71, 67], [52, 73]],
];

function inside(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function render(size, scale) {
  const SS = 4;
  const px = Buffer.alloc(size * size * 3);
  for (let py = 0; py < size; py++) {
    for (let pxl = 0; pxl < size; pxl++) {
      let hit = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const gx = ((pxl + (sx + 0.5) / SS) / size) * 100;
          const gy = ((py + (sy + 0.5) / SS) / size) * 100;
          const x = 50 + (gx - 50) / scale;
          const y = 50 + (gy - 50) / scale;
          if (PAGES.some((p) => inside(p, x, y))) hit++;
        }
      }
      const a = hit / (SS * SS);
      const o = (py * size + pxl) * 3;
      for (let k = 0; k < 3; k++) px[o + k] = Math.round(ACCENT[k] * (1 - a) + WHITE[k] * a);
    }
  }
  return px;
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function png(size, scale, alpha = false) {
  const rgb = render(size, scale);
  const n = alpha ? 4 : 3;
  const raw = Buffer.alloc((size * n + 1) * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const o = y * (size * n + 1) + 1 + x * n;
      rgb.copy(raw, o, (y * size + x) * 3, (y * size + x) * 3 + 3);
      if (alpha) raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = alpha ? 6 : 2; // RGB with no alpha for the Apple icon (it must not be transparent); RGBA only for the .ico, which Next needs
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
function ico(pngBytes, size) {
  const head = Buffer.alloc(22);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(1, 4);
  head[6] = size;
  head[7] = size;
  head.writeUInt16LE(1, 10);
  head.writeUInt16LE(32, 12);
  head.writeUInt32LE(pngBytes.length, 14);
  head.writeUInt32LE(22, 18);
  return Buffer.concat([head, pngBytes]);
}

mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon-192.png", png(192, 1.2));
writeFileSync("public/icons/icon-512.png", png(512, 1.2));
writeFileSync("public/icons/maskable-512.png", png(512, 1)); // mark kept in the middle 60%
writeFileSync("src/app/apple-icon.png", png(180, 1.2));
writeFileSync("src/app/icon.png", png(512, 1.2));
writeFileSync("src/app/favicon.ico", ico(png(32, 1.3, true), 32));
console.log("icons written");
