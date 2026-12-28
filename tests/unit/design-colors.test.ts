import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import config from '../../tailwind.config';

type Shades = Record<string, string>;
const colors = config.theme.extend.colors as unknown as Record<string, Shades> & { ink: string };
const { surface, accent, content, live, warn, ok, pane, icon } = colors;

function channels(hex: string): number[] {
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Purple, violet and magenta: hues from 245 to 335 degrees with visible color. */
function isPurple(hex: string): boolean {
  const [r, g, b] = channels(hex);
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  if (range < 0.03) return false;
  const sector =
    max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return sector * 60 >= 245 && sector * 60 <= 335;
}

describe('interface colors', () => {
  it('uses no purple in the app, the phone pages or the logo', () => {
    const files = ['tailwind.config.ts', 'public/remote/base.css', 'src/assets/logo.svg'];
    const found = files.flatMap((file) =>
      (fs.readFileSync(file, 'utf8').match(/#[0-9a-f]{6}\b/gi) ?? [])
        .filter(isPurple)
        .map((hex) => `${file} ${hex}`),
    );
    expect(found).toEqual([]);
  });

  it('keeps text readable on every panel', () => {
    const texts = [...Object.values(content), accent[400], live[300], warn[300], ok[400]];
    for (const text of texts) {
      for (const shade of ['950', '900', '850', '800']) {
        expect(contrast(text, surface[shade]), `${text} on ${shade}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    for (const color of Object.values(icon)) {
      expect(contrast(color, surface[900])).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps labels readable on buttons and tiles', () => {
    for (const fill of [accent[400], accent[500], accent[600], pane.songs]) {
      expect(contrast(colors.ink, fill), `ink on ${fill}`).toBeGreaterThanOrEqual(4.5);
    }
    for (const fill of [pane.bible, pane.slides, pane.media, live[500]]) {
      expect(contrast('#ffffff', fill), `white on ${fill}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('gives the phone pages the same colors as the app', () => {
    const css = fs.readFileSync('public/remote/base.css', 'utf8');
    const variable = (name: string) => new RegExp(`--${name}: (#[0-9a-f]{6})`).exec(css)?.[1];
    expect(variable('bg')).toBe(surface[950]);
    expect(variable('panel')).toBe(surface[850]);
    expect(variable('text')).toBe(content.DEFAULT);
    expect(variable('accent')).toBe(accent[500]);
    expect(variable('accent-ink')).toBe(colors.ink);
  });
});
