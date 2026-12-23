#!/usr/bin/env node
/**
 * Generate the logo: a man kneeling in prayer in front of a golden light.
 *
 * It is drawn from the few shapes below with plain arithmetic (no fonts, no image
 * libraries), so it can be regenerated on any machine from this script:
 *
 *   node scripts/generate-icon.mjs
 *
 * Output: build/icon.ico (PNG-compressed entries for 16, 32, 48 and 256 px),
 * build/icon.png (512 px) and src/assets/logo.svg (shown in the app's menu).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZES = [16, 32, 48, 256];
const BUILD_DIR = path.join(process.cwd(), 'build');
const LOGO_SVG = path.join(process.cwd(), 'src', 'assets', 'logo.svg');

const COLORS = { top: '#574170', bottom: '#1f152b', light: '#f5b930', figure: '#23142f' };

// Everything is measured on a 256 x 256 canvas.
const TILE = { x: 8, y: 8, size: 240, radius: 52 };
const LIGHT = { x: 128, y: 128, radius: 96 };
const HEAD = { x: 143, y: 74, radius: 20 };
/** The back, from the neck down to the seat: a start point, then cubic curves. */
const BODY = {
  start: [124, 94],
  curves: [
    [106, 96, 92, 115, 87, 142],
    [83, 162, 80, 176, 86, 188],
    [100, 192, 122, 192, 138, 186],
    [134, 164, 138, 142, 140, 120],
    [141, 104, 136, 94, 124, 94],
  ],
};
/** Thigh, lower leg, and the arm with the hands raised in prayer. */
const LIMBS = [
  {
    width: 27,
    points: [
      [106, 172],
      [153, 186],
    ],
  },
  {
    width: 17,
    points: [
      [153, 191],
      [78, 193],
    ],
  },
  {
    width: 15,
    points: [
      [128, 110],
      [151, 136],
      [172, 100],
    ],
  },
];

function hexToRgb(hex) {
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
}

const RGB = Object.fromEntries(Object.entries(COLORS).map(([name, hex]) => [name, hexToRgb(hex)]));

function flattenBody() {
  const points = [BODY.start];
  let [x0, y0] = BODY.start;
  for (const [x1, y1, x2, y2, x3, y3] of BODY.curves) {
    for (let step = 1; step <= 24; step += 1) {
      const t = step / 24;
      const u = 1 - t;
      points.push([
        u ** 3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3,
        u ** 3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3,
      ]);
    }
    [x0, y0] = [x3, y3];
  }
  return points;
}

const BODY_POINTS = flattenBody();

function insideTile(x, y) {
  const half = TILE.size / 2;
  const dx = Math.max(Math.abs(x - TILE.x - half) - (half - TILE.radius), 0);
  const dy = Math.max(Math.abs(y - TILE.y - half) - (half - TILE.radius), 0);
  return Math.hypot(dx, dy) <= TILE.radius;
}

function insideCircle(x, y, circle) {
  return Math.hypot(x - circle.x, y - circle.y) <= circle.radius;
}

function insidePolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function insideLimb(x, y, limb) {
  return limb.points.slice(1).some(([bx, by], index) => {
    const [ax, ay] = limb.points[index];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - ax - t * dx, y - ay - t * dy) <= limb.width / 2;
  });
}

/** The colour at one point of the canvas, or null outside the tile. */
function colorAt(x, y) {
  if (!insideTile(x, y)) return null;
  if (insideCircle(x, y, LIGHT)) {
    const figure =
      insideCircle(x, y, HEAD) ||
      insidePolygon(x, y, BODY_POINTS) ||
      LIMBS.some((limb) => insideLimb(x, y, limb));
    return figure ? RGB.figure : RGB.light;
  }
  const t = (y - TILE.y) / TILE.size;
  return RGB.top.map((value, channel) => value + (RGB.bottom[channel] - value) * t);
}

function render(size) {
  const pixels = Buffer.alloc(size * size * 4);
  // Several samples in each pixel give smooth edges.
  const samples = size <= 48 ? 12 : 5;

  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      const sum = [0, 0, 0];
      let covered = 0;
      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const x = ((px + (sx + 0.5) / samples) * 256) / size;
          const y = ((py + (sy + 0.5) / samples) * 256) / size;
          const color = colorAt(x, y);
          if (!color) continue;
          covered += 1;
          for (let channel = 0; channel < 3; channel += 1) sum[channel] += color[channel];
        }
      }
      if (covered === 0) continue;
      const offset = (py * size + px) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        pixels[offset + channel] = Math.round(sum[channel] / covered);
      }
      pixels[offset + 3] = Math.round((covered / samples ** 2) * 255);
    }
  }

  return pixels;
}

function renderSvg() {
  const limbs = LIMBS.map(
    ({ width, points }) => `<polyline points="${points.join(' ')}" stroke-width="${width}"/>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
<!-- Made by scripts/generate-icon.mjs. Change it there. -->
<linearGradient id="tile" x2="0" y2="1"><stop stop-color="${COLORS.top}"/><stop offset="1" stop-color="${COLORS.bottom}"/></linearGradient>
<rect x="${TILE.x}" y="${TILE.y}" width="${TILE.size}" height="${TILE.size}" rx="${TILE.radius}" fill="url(#tile)"/>
<circle cx="${LIGHT.x}" cy="${LIGHT.y}" r="${LIGHT.radius}" fill="${COLORS.light}"/>
<g fill="${COLORS.figure}">
<circle cx="${HEAD.x}" cy="${HEAD.y}" r="${HEAD.radius}"/>
<path d="M${BODY.start.join(' ')}${BODY.curves.map((curve) => `C${curve.join(' ')}`).join('')}Z"/>
</g>
<g fill="none" stroke="${COLORS.figure}" stroke-linecap="round" stroke-linejoin="round">
${limbs.join('\n')}
</g>
</svg>
`;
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
fs.writeFileSync(LOGO_SVG, renderSvg());

console.log('Wrote build/icon.png (512px)');
console.log('Wrote src/assets/logo.svg');
