#!/usr/bin/env node
/**
 * Draw the ready-made slide backgrounds.
 *
 * Every picture is original and drawn by this script, so there is no photo licence to
 * track. The Chromium that Playwright uses for the tests does the drawing:
 *
 *   npx playwright install chromium   (once)
 *   node scripts/generate-backgrounds.mjs
 *
 * Output: public/backgrounds/<id>.webp, 1920 x 1080. The ids are in shared/backgrounds.ts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const OUTPUT = path.join(process.cwd(), 'public', 'backgrounds');

/* global document */
/** Runs inside the browser page. */
function drawAll() {
  const W = 1920;
  const H = 1080;

  // The same seed gives the same picture every time.
  const random = (seed) => () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const scene = (seed, draw) => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const c = canvas.getContext('2d');
    const r = random(seed);
    const tools = {
      sky(...stops) {
        const g = c.createLinearGradient(0, 0, 0, H);
        stops.forEach(([at, color]) => g.addColorStop(at, color));
        c.fillStyle = g;
        c.fillRect(0, 0, W, H);
      },
      glow(x, y, radius, rgb, alpha) {
        const g = c.createRadialGradient(x, y, 0, x, y, radius);
        g.addColorStop(0, `rgba(${rgb},${alpha})`);
        g.addColorStop(0.4, `rgba(${rgb},${alpha * 0.38})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        c.fillStyle = g;
        c.fillRect(0, 0, W, H);
      },
      dot(x, y, radius, rgb, alpha) {
        c.fillStyle = `rgba(${rgb},${alpha})`;
        c.beginPath();
        c.arc(x, y, radius, 0, Math.PI * 2);
        c.fill();
      },
      hill(base, height, color, phase, stretch = 1) {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(0, H);
        for (let x = 0; x <= W; x += 8) {
          const t = (x / W) * Math.PI * 2 * stretch;
          c.lineTo(
            x,
            base - height * (Math.sin(t + phase) * 0.6 + Math.sin(t * 2.3 + phase * 2) * 0.25),
          );
        }
        c.lineTo(W, H);
        c.fill();
      },
    };
    draw(c, r, tools);
    // A little grain stops visible bands on a projector.
    const image = c.getImageData(0, 0, W, H);
    for (let i = 0; i < image.data.length; i += 4) {
      const n = (r() - 0.5) * 5;
      image.data[i] += n;
      image.data[i + 1] += n;
      image.data[i + 2] += n;
    }
    c.putImageData(image, 0, 0);
    return canvas.toDataURL('image/webp', 0.86);
  };

  return {
    candlelight: scene(11, (c, r, t) => {
      t.sky([0, '#1c0d08'], [0.6, '#33180b'], [1, '#4a230d']);
      t.glow(W * 0.5, H * 1.05, 1100, '255,150,50', 0.5);
      for (let i = 0; i < 46; i++) {
        const x = r() * W;
        const y = H * (0.5 + r() * 0.5);
        const size = 14 + r() * 62;
        c.filter = `blur(${3 + r() * 9}px)`;
        t.dot(x, y, size, r() > 0.4 ? '255,176,74' : '255,122,48', 0.1 + r() * 0.24);
      }
      c.filter = 'none';
    }),

    sunrise: scene(23, (c, r, t) => {
      t.sky([0, '#22325f'], [0.38, '#7a4a78'], [0.62, '#e0805a'], [0.78, '#ffc678']);
      t.glow(W * 0.5, H * 0.74, 900, '255,226,150', 0.85);
      t.dot(W * 0.5, H * 0.74, 74, '255,246,214', 0.95);
      t.hill(H * 0.8, 46, '#8c4a5c', 0.4, 1.4);
      t.hill(H * 0.88, 52, '#55304f', 2.1, 1.1);
      t.hill(H * 0.97, 44, '#2a1b38', 4, 1.6);
    }),

    'night-sky': scene(37, (c, r, t) => {
      t.sky([0, '#050b24'], [0.6, '#10255a'], [1, '#27427f']);
      c.save();
      c.translate(W * 0.5, H * 0.4);
      c.rotate(-0.42);
      c.filter = 'blur(60px)';
      c.fillStyle = 'rgba(150,160,235,0.2)';
      c.fillRect(-1300, -110, 2600, 220);
      c.filter = 'none';
      c.restore();
      for (let i = 0; i < 620; i++) {
        t.dot(r() * W, r() * H * 0.86, 0.5 + r() * r() * 2.4, '232,238,255', 0.25 + r() * 0.75);
      }
      t.glow(W * 0.77, H * 0.2, 150, '255,250,225', 0.7);
      t.dot(W * 0.77, H * 0.2, 5, '255,255,245', 1);
      t.hill(H * 0.94, 44, '#060d22', 1.2, 1.3);
    }),

    'stained-glass': scene(41, (c, r, t) => {
      t.sky([0, '#160b24'], [1, '#160b24']);
      const colors = ['#7a1f3d', '#b5541c', '#d79a22', '#1f6b5c', '#1d4f91', '#5b2d8c', '#8f2a6b'];
      const cx = W / 2;
      const cy = H / 2;
      const rings = [0, 130, 280, 460, 680, 940, 1240];
      for (let ring = 1; ring < rings.length; ring++) {
        const count = 12 * Math.min(ring, 3);
        const turn = ring % 2 ? 0 : Math.PI / count;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + turn;
          const b = ((i + 1) / count) * Math.PI * 2 + turn;
          c.beginPath();
          c.arc(cx, cy, rings[ring - 1], a, b);
          c.arc(cx, cy, rings[ring], b, a, true);
          c.closePath();
          c.globalAlpha = 0.62 + r() * 0.38;
          c.fillStyle = colors[(i + ring * 2) % colors.length];
          c.fill();
          c.globalAlpha = 1;
          c.strokeStyle = '#0c0614';
          c.lineWidth = 9;
          c.stroke();
        }
      }
      t.glow(cx, cy, 620, '255,226,160', 0.42);
      const edge = c.createRadialGradient(cx, cy, 420, cx, cy, 1150);
      edge.addColorStop(0, 'rgba(12,6,20,0)');
      edge.addColorStop(1, 'rgba(12,6,20,0.82)');
      c.fillStyle = edge;
      c.fillRect(0, 0, W, H);
    }),

    ocean: scene(53, (c, r, t) => {
      t.sky([0, '#8fd0dc'], [0.4, '#d3eeea'], [0.42, '#2a93a5'], [1, '#063a56']);
      t.glow(W * 0.5, H * 0.38, 640, '255,252,226', 0.75);
      for (let i = 0; i < 520; i++) {
        const depth = r();
        const y = H * (0.43 + depth * depth * 0.57);
        const width = 30 + depth * 250;
        const near = 1 - Math.min(1, Math.abs((r() * W - W / 2) / W));
        c.fillStyle = `rgba(214,248,246,${0.05 + near * 0.13})`;
        c.beginPath();
        c.ellipse(r() * W, y, width, 1 + depth * 4, 0, 0, Math.PI * 2);
        c.fill();
      }
    }),

    'green-hills': scene(67, (c, r, t) => {
      t.sky([0, '#5fa8d3'], [0.65, '#d8eef0']);
      t.glow(W * 0.24, H * 0.2, 560, '255,248,214', 0.8);
      c.filter = 'blur(16px)';
      for (let i = 0; i < 30; i++) {
        const group = Math.floor(i / 10);
        t.dot(
          W * (0.42 + group * 0.22) + (r() - 0.5) * 330,
          H * (0.17 + (group % 2) * 0.13) + (r() - 0.5) * 44,
          34 + r() * 44,
          '255,255,255',
          0.42,
        );
      }
      c.filter = 'none';
      t.hill(H * 0.62, 62, '#8dbf9a', 0.8, 1.2);
      t.hill(H * 0.73, 70, '#5a9f63', 2.6, 1);
      t.hill(H * 0.85, 62, '#37803f', 4.4, 1.3);
      t.hill(H * 0.98, 50, '#1f5a2c', 0.2, 1.1);
    }),

    'soft-light': scene(79, (c, r, t) => {
      t.sky([0, '#3d2466'], [0.55, '#7b3f7d'], [1, '#c9687a']);
      t.glow(W * 0.16, H * 0.12, 900, '255,206,140', 0.5);
      t.glow(W * 0.9, H * 0.85, 820, '110,120,230', 0.5);
      c.filter = 'blur(26px)';
      for (let i = 0; i < 7; i++) {
        c.save();
        c.translate(W * 0.08, -90);
        c.rotate(-0.98 + i * 0.13);
        c.fillStyle = `rgba(255,232,196,${0.05 + r() * 0.07})`;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(-80 - r() * 70, 2300);
        c.lineTo(80 + r() * 70, 2300);
        c.fill();
        c.restore();
      }
      c.filter = 'none';
    }),

    christmas: scene(97, (c, r, t) => {
      t.sky([0, '#0a2a20'], [0.7, '#0f4030'], [1, '#175341']);
      t.glow(W * 0.5, 0, 900, '255,214,130', 0.28);
      const tree = (x, height, color) => {
        c.fillStyle = color;
        for (let layer = 0; layer < 4; layer++) {
          const top = H - height + layer * height * 0.19;
          const half = height * (0.12 + layer * 0.065);
          c.beginPath();
          c.moveTo(x, top);
          c.lineTo(x - half, top + height * 0.4);
          c.lineTo(x + half, top + height * 0.4);
          c.fill();
        }
      };
      for (let x = -40; x < W + 100; x += 150) tree(x + r() * 60, 270 + r() * 130, '#0c3527');
      for (let x = 20; x < W + 100; x += 210) tree(x + r() * 70, 180 + r() * 130, '#07251b');
      for (const [sag, y] of [[110, 14]]) {
        for (let i = 0; i <= 34; i++) {
          const part = ((i / 34) * 3) % 1;
          const lightY = y + sag * 4 * part * (1 - part);
          const rgb = ['255,206,92', '236,84,70', '255,240,205'][i % 3];
          t.glow((i / 34) * W, lightY, 46, rgb, 0.55);
          t.dot((i / 34) * W, lightY, 7, rgb, 1);
        }
      }
      for (let i = 0; i < 260; i++) {
        t.dot(r() * W, r() * H, 1 + r() * 3.6, '255,255,255', 0.16 + r() * 0.5);
      }
    }),
  };
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const pictures = await page.evaluate(drawAll);
  fs.mkdirSync(OUTPUT, { recursive: true });
  for (const [id, url] of Object.entries(pictures)) {
    const data = Buffer.from(url.split(',')[1], 'base64');
    fs.writeFileSync(path.join(OUTPUT, `${id}.webp`), data);
    console.log(`${id}.webp  ${Math.round(data.length / 1024)} KB`);
  }
} finally {
  await browser.close();
}
