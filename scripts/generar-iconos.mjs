import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const PUBLIC_DIR = path.resolve("public");

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function crearPng(size, maskable = false) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const bg = [20, 24, 28]; // #14181c
  const ac = [242, 183, 5]; // #f2b705

  const glyph = [
    "10000001100",
    "10000011100",
    "10000001100",
    "10000001100",
    "10000001100",
    "10000001100",
    "11111011110"
  ];

  // Maskable icons keep 16% safe-zone padding on all sides
  const borderPad = Math.round(size * (maskable ? 0.16 : 0.08));
  const borderWidth = Math.max(4, Math.round(size * (maskable ? 0.036 : 0.045)));
  const glyphW = glyph[0].length;
  const glyphH = glyph.length;
  const cell = Math.floor((size * (maskable ? 0.42 : 0.52)) / glyphW);
  const startX = Math.floor((size - glyphW * cell) / 2);
  const startY = Math.floor((size - glyphH * cell) / 2);

  const rowLen = 1 + size * 3;
  const raw = Buffer.alloc(rowLen * size);

  for (let y = 0; y < size; y++) {
    const rowStart = y * rowLen;
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      let color = bg;

      const inOuter =
        x >= borderPad &&
        x < size - borderPad &&
        y >= borderPad &&
        y < size - borderPad;
      const inInner =
        x >= borderPad + borderWidth &&
        x < size - borderPad - borderWidth &&
        y >= borderPad + borderWidth &&
        y < size - borderPad - borderWidth;

      if (inOuter && !inInner) color = ac;

      const gx = Math.floor((x - startX) / cell);
      const gy = Math.floor((y - startY) / cell);
      if (
        gx >= 0 &&
        gx < glyphW &&
        gy >= 0 &&
        gy < glyphH &&
        glyph[gy][gx] === "1"
      ) {
        color = ac;
      }

      const px = rowStart + 1 + x * 3;
      raw[px] = color[0];
      raw[px + 1] = color[1];
      raw[px + 2] = color[2];
    }
  }

  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

fs.mkdirSync(PUBLIC_DIR, { recursive: true });
for (const [nombre, size, maskable] of [
  ["pwa-192x192.png", 192, false],
  ["pwa-512x512.png", 512, false],
  ["pwa-maskable-512x512.png", 512, true],
  ["apple-touch-icon.png", 180, false]
]) {
  fs.writeFileSync(path.join(PUBLIC_DIR, nombre), crearPng(size, maskable));
}
