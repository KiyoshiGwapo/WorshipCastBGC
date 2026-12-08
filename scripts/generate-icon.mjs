#!/usr/bin/env node
/**
 * Generate the Windows application icon.
 *
 * A projector screen with three lyric lines on a deep navy tile: legible at 16 px,
 * still sharp at 256 px. Everything is drawn with plain arithmetic (no fonts, no
 * image libraries) so the icon can be regenerated on any machine from this script:
 *
 *   node scripts/generate-icon.mjs
 *
 * Output: build/icon.ico (PNG-compressed entries for 16, 32, 48 and 256 px).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZES = [16, 32, 48, 256];
const BUILD_DIR = path.join(process.cwd(), 'build');

const COLORS = {
  top: [13, 24, 39],
  bottom: [8, 14, 24],
  screenFill: [12, 22, 34],
  accent: [62, 230, 168],
  text: [245, 248, 252],
};

function hexToRgb(hex) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

const accent = hexToRgb('#3ee6a8');

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Signed distance to a rounded rectangle, used for analytic anti-aliasing. */
function roundedRectDistance(x, y, left, top, width, height, radius) {
  const cx = left + width / 2;
  const cy = top + height / 2;
  const dx = Math.abs(x - cx) - (width / 2 - radius);
  const dy = Math.abs(y - cy) - (height / 2 - radius);
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inside = Math.min(Math.max(dx, dy), 0);
  return outside + inside - radius;
}

function coverage(distance) {
  // One-pixel wide smooth edge.
  return Math.min(1, Math.max(0, 0.5 - distance));
}

function render(size) {
  const pixels = Buffer.alloc(size * size * 4);
  const unit = size / 256;

  // Geometry in 256-space, scaled per size.
  const tile = { x: 8 * unit, y: 8 * unit, w: 240 * unit, h: 240 * unit, r: 52 * unit };
  const screen = { x: 44 * unit, y: 58 * unit, w: 168 * unit, h: 128 * unit, r: 14 * unit };
  const stroke = Math.max(1.2, 9 * unit);

  const bars = [
    { x: 68, y: 86, w: 120, h: 13 },
    { x: 68, y: 112, w: 96, h: 13 },
    { x: 68, y: 138, w: 64, h: 13 },
  ];

  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      const x = px + 0.5;
      const y = py + 0.5;
      const offset = (py * size + px) * 4;

      const tileDistance = roundedRectDistance(x, y, tile.x, tile.y, tile.w, tile.h, tile.r);
      const tileAlpha = coverage(tileDistance);
      if (tileAlpha <= 0) {
        pixels[offset] = 0;
        pixels[offset + 1] = 0;
        pixels[offset + 2] = 0;
        pixels[offset + 3] = 0;
        continue;
      }

      // Vertical gradient background.
      const t = Math.min(1, Math.max(0, y / size));
      let color = mix(COLORS.top, COLORS.bottom, t);

      // Screen: darker fill with an accent outline.
      const screenDistance = roundedRectDistance(
        x,
        y,
        screen.x,
        screen.y,
        screen.w,
        screen.h,
        screen.r,
      );
      const screenFill = coverage(screenDistance);
      if (screenFill > 0) {
        color = mix(color, COLORS.screenFill, screenFill);
      }
      const ring = coverage(Math.abs(screenDistance + stroke / 2) - stroke / 2);
      if (ring > 0) {
        color = mix(color, accent, ring);
      }

      // Lyric lines.
      for (const bar of bars) {
        const barDistance = roundedRectDistance(
          x,
          y,
          bar.x * unit,
          bar.y * unit,
          bar.w * unit,
          bar.h * unit,
          (bar.h / 2) * unit,
        );
        const barAlpha = coverage(barDistance);
        if (barAlpha > 0) {
          const barColor = bar.w === 64 ? accent : COLORS.text;
          color = mix(color, barColor, barAlpha);
        }
      }

      pixels[offset] = Math.round(color[0]);
      pixels[offset + 1] = Math.round(color[1]);
      pixels[offset + 2] = Math.round(color[2]);
      pixels[offset + 3] = Math.round(tileAlpha * 255);
    }
  }

  return pixels;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

function encodePng(size, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let row = 0; row < size; row += 1) {
    raw[row * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, row * (stride + 1) + 1, row * stride, (row + 1) * stride);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function encodeIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // icon
  header.writeUInt16LE(images.length, 4);

  const entries = Buffer.alloc(16 * images.length);
  let offset = header.length + entries.length;
  images.forEach((image, index) => {
    const { size, png } = image;
    const entry = index * 16;
    entries[entry] = size >= 256 ? 0 : size;
    entries[entry + 1] = size >= 256 ? 0 : size;
    entries[entry + 2] = 0; // palette
    entries[entry + 3] = 0; // reserved
    entries.writeUInt16LE(1, entry + 4); // planes
    entries.writeUInt16LE(32, entry + 6); // bits per pixel
    entries.writeUInt32LE(png.length, entry + 8);
    entries.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });

  return Buffer.concat([header, entries, ...images.map((image) => image.png)]);
}

fs.mkdirSync(BUILD_DIR, { recursive: true });

const images = SIZES.map((size) => ({ size, png: encodePng(size, render(size)) }));
const ico = encodeIco(images);
fs.writeFileSync(path.join(BUILD_DIR, 'icon.ico'), ico);

// A 512 px PNG is handy for docs and the README.
fs.writeFileSync(path.join(BUILD_DIR, 'icon.png'), encodePng(512, render(512)));

console.log(`Wrote build/icon.ico (${ico.length} bytes, sizes: ${SIZES.join(', ')})`);
console.log('Wrote build/icon.png (512px)');
