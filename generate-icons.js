#!/usr/bin/env node
// Generate PWA icons locally (no downloads).
// Produces icons/icon-192.png, icon-512.png, apple-touch-icon.png
// using a hand-rolled PNG encoder (zlib is built-in).

const fs = require("fs");
const zlib = require("zlib");
const path = require("path");

const OUT = path.join(__dirname, "icons");
fs.mkdirSync(OUT, { recursive: true });

const THEME_RGB = [14, 116, 144];    // #0e7490 teal background
const MEAT_RGB = [217, 95, 78];      // #d95f4e meat red
const MEAT_DARK_RGB = [179, 70, 59]; // #b3463b
const BONE_RGB = [242, 232, 226];    // #f2e8e2
const FAT_RGB = [247, 215, 94];      // #f7d794

const bg = THEME_RGB;

function png(width, height, draw) {
  // Create RGBA pixel buffer
  const pixels = Buffer.alloc(width * height * 4, 0);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const c = draw(x, y);
      pixels[idx] = c[0];
      pixels[idx + 1] = c[1];
      pixels[idx + 2] = c[2];
      pixels[idx + 3] = c[3];
    }
  }

  // Filter bytes: one filter byte (0 = none) per scanline
  const withFilter = Buffer.alloc(pixels.length + height);
  let off = 0;
  for (let y = 0; y < height; y++) {
    withFilter[off++] = 0;
    pixels.copy(withFilter, off, y * width * 4, (y + 1) * width * 4);
    off += width * 4;
  }

  const idat = zlib.deflateSync(withFilter, { level: 9 });

  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const buf = Buffer.concat([len, Buffer.from(type), data]);
    let crc = 0xFFFFFFFF;
    for (let i = 4; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
      }
    }
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc >>> 0, 0);
    return Buffer.concat([buf, crcBuf]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const iend = chunk("IEND", Buffer.alloc(0));

  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    iend
  ]);
}

function drawIcon(w, h) {
  const cx = w / 2;
  const cy = h / 2;
  const r = w * 0.42;
  return (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const d2 = dx * dx + dy * dy;

    // Background circle
    if (d2 <= r * r) {
      return bg;
    }

    // Rounded-square container: use a squircle-ish fallback via border radius approximation
    // Simpler: fill whole bg then draw meat inside
    return bg;
  };
}

// Better: full rounded rect + meat illustration
function drawIconFull(w, h) {
  const cx = w / 2;
  const cy = h / 2;
  const pad = w * 0.10;
  // rounded rect radius
  const rr = w * 0.18;
  return (x, y) => {
    const dx = Math.abs(x - cx);
    const dy = Math.abs(y - cy);
    const inside =
      dx <= w / 2 - pad && dy <= h / 2 - pad
        ? true
        : dx <= w / 2 && dy <= h / 2 &&
          (dx - (w / 2 - pad)) * (dx - (w / 2 - pad)) +
            (dy - (h / 2 - pad)) * (dy - (h / 2 - pad)) <=
            rr * rr;

    if (!inside) return [0, 0, 0, 0]; // transparent outside

    // Background rounded rect
    // Meat shape: a big red oval slightly right-center, a white bone top-left, fat marbling
    const mx = cx + w * 0.06;
    const my = cy + h * 0.02;
    const mr = w * 0.30;
    const md2 = ((x - mx) * (x - mx)) / (mr * mr) + ((y - my) * (y - my)) / ((mr * 1.15) * (mr * 1.15));

    // Bone (white, top-left of meat)
    const bx = cx - w * 0.14;
    const by = cy - h * 0.12;
    const br = w * 0.11;
    const bd2 = ((x - bx) * (x - bx)) / (br * br) + ((y - by) * (y - by)) / ((br * 0.9) * (br * 0.9));

    if (bd2 <= 1) return BONE_RGB;
    if (md2 <= 1) {
      // slight shading gradient
      const shade = 1 - (x - (mx - mr)) / (mr * 2);
      const f = Math.max(0, Math.min(1, shade));
      return [
        Math.round(MEAT_DARK_RGB[0] * (1 - f) + MEAT_RGB[0] * f),
        Math.round(MEAT_DARK_RGB[1] * (1 - f) + MEAT_RGB[1] * f),
        Math.round(MEAT_DARK_RGB[2] * (1 - f) + MEAT_RGB[2] * f),
        255
      ];
    }
    // fat speckles
    const fx = (x * 17 + y * 31) % 97;
    const fy = (x * 23 + y * 7) % 91;
    if (fx < 3 && fy < 3 && dx * dx + dy * dy < (w * 0.35) * (w * 0.35)) {
      return FAT_RGB;
    }
    return bg;
  };
}

function write(name, size) {
  const buf = png(size, size, drawIconFull(size, size));
  fs.writeFileSync(path.join(OUT, name), buf);
  console.log("wrote", name, size + "x" + size, buf.length, "bytes");
}

write("icon-192.png", 192);
write("icon-512.png", 512);
write("apple-touch-icon.png", 180);
console.log("done");
