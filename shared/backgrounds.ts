import type { LiveBackground, SlideBackground } from './models';

/** Ready-made backgrounds, drawn by scripts/generate-backgrounds.mjs into public/backgrounds. */
export const BACKGROUND_SCENES = [
  { id: 'candlelight', name: 'Candlelight' },
  { id: 'sunrise', name: 'Sunrise' },
  { id: 'night-sky', name: 'Night sky' },
  { id: 'stained-glass', name: 'Stained glass' },
  { id: 'ocean', name: 'Ocean' },
  { id: 'green-hills', name: 'Green hills' },
  { id: 'soft-light', name: 'Soft light' },
  { id: 'christmas', name: 'Christmas' },
] as const;

export const BACKGROUND_COLORS = [
  { value: '#000000', name: 'Black' },
  { value: '#0b2545', name: 'Navy' },
  { value: '#14532d', name: 'Green' },
  { value: '#134e4a', name: 'Teal' },
  { value: '#4c1d95', name: 'Purple' },
  { value: '#7f1d1d', name: 'Wine red' },
  { value: '#713f12', name: 'Brown' },
  { value: '#374151', name: 'Grey' },
] as const;

/** Darkness, in percent, that keeps white words readable on most photos. */
export const DEFAULT_BACKGROUND_DIM = 35;
export const MAX_BACKGROUND_DIM = 80;

export const DEFAULT_SLIDE_BACKGROUND: SlideBackground = {
  kind: 'theme',
  value: '',
  dim: DEFAULT_BACKGROUND_DIM,
};

/** Address of a ready-made background, relative to the app's index.html. */
export function sceneUrl(id: string): string {
  return `./backgrounds/${id}.webp`;
}

/** Turn stored JSON into a valid choice. Anything unknown becomes the theme background. */
export function sanitizeSlideBackground(input: unknown): SlideBackground {
  if (!input || typeof input !== 'object') return { ...DEFAULT_SLIDE_BACKGROUND };
  const { kind, value, dim } = input as Partial<SlideBackground>;
  if (typeof value !== 'string') return { ...DEFAULT_SLIDE_BACKGROUND };
  const valid =
    kind === 'theme' ||
    (kind === 'color' && /^#[0-9a-f]{6}$/i.test(value)) ||
    (kind === 'scene' && BACKGROUND_SCENES.some((scene) => scene.id === value)) ||
    ((kind === 'image' || kind === 'video') && value.length > 0 && value.length <= 300);
  if (!valid) return { ...DEFAULT_SLIDE_BACKGROUND };
  const darkness = typeof dim === 'number' && Number.isFinite(dim) ? dim : DEFAULT_BACKGROUND_DIM;
  return { kind, value, dim: Math.min(MAX_BACKGROUND_DIM, Math.max(0, Math.round(darkness))) };
}

/**
 * What to draw behind the slides, or null for the background of the theme. A picture that
 * is no longer in the media library also gives null, so the screen never shows a broken one.
 */
export function resolveSlideBackground(
  choice: SlideBackground,
  mediaUrl: (fileName: string) => string | null,
): LiveBackground | null {
  if (choice.kind === 'theme') return null;
  if (choice.kind === 'color') {
    return { color: choice.value, imageUrl: null, videoUrl: null, dim: 0 };
  }
  const url = choice.kind === 'scene' ? sceneUrl(choice.value) : mediaUrl(choice.value);
  if (!url) return null;
  return {
    color: '#000000',
    imageUrl: choice.kind === 'video' ? null : url,
    videoUrl: choice.kind === 'video' ? url : null,
    dim: choice.dim,
  };
}
