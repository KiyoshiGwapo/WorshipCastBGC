import type { Slide, SlideKind, SlideStyle } from './models';

/**
 * Slide factory and normaliser.
 *
 * Presenter, importer and database all go through these helpers so a slide is
 * always complete, even when it was created by an older version or an import file.
 */

let counter = 0;

/** Client-side unique id. Deterministic enough for React keys and drag and drop. */
export function createSlideId(): string {
  counter += 1;
  const random = Math.random().toString(36).slice(2, 8);
  return `slide-${Date.now().toString(36)}-${counter}-${random}`;
}

export function createSlide(kind: SlideKind, init: Partial<Slide> = {}): Slide {
  return {
    id: init.id ?? createSlideId(),
    kind,
    title: init.title ?? defaultTitle(kind),
    text: init.text ?? '',
    reference: init.reference ?? '',
    imagePath: init.imagePath ?? null,
    videoPath: init.videoPath ?? null,
    style: init.style ?? {},
    notes: init.notes ?? '',
  };
}

export function normalizeSlide(input: Partial<Slide> | null | undefined): Slide {
  if (!input || typeof input !== 'object') return createSlide('text');
  return {
    id: typeof input.id === 'string' && input.id.length > 0 ? input.id : createSlideId(),
    kind: isSlideKind(input.kind) ? input.kind : 'text',
    title: typeof input.title === 'string' ? input.title : '',
    text: typeof input.text === 'string' ? input.text : '',
    reference: typeof input.reference === 'string' ? input.reference : '',
    imagePath: typeof input.imagePath === 'string' && input.imagePath ? input.imagePath : null,
    videoPath: typeof input.videoPath === 'string' && input.videoPath ? input.videoPath : null,
    style: normalizeStyle(input.style),
    notes: typeof input.notes === 'string' ? input.notes : '',
  };
}

export function normalizeStyle(input: Partial<SlideStyle> | null | undefined): SlideStyle {
  if (!input || typeof input !== 'object') return {};
  const style: SlideStyle = {};
  if (typeof input.fontFamily === 'string') style.fontFamily = input.fontFamily;
  if (typeof input.fontSize === 'number' && Number.isFinite(input.fontSize)) {
    style.fontSize = clamp(input.fontSize, 12, 240);
  }
  if (typeof input.fontWeight === 'number' && Number.isFinite(input.fontWeight)) {
    style.fontWeight = clamp(input.fontWeight, 100, 900);
  }
  if (typeof input.color === 'string') style.color = input.color;
  if (input.align === 'left' || input.align === 'center' || input.align === 'right') {
    style.align = input.align;
  }
  if (
    input.verticalAlign === 'top' ||
    input.verticalAlign === 'middle' ||
    input.verticalAlign === 'bottom'
  ) {
    style.verticalAlign = input.verticalAlign;
  }
  if (typeof input.outlineWidth === 'number') style.outlineWidth = clamp(input.outlineWidth, 0, 20);
  if (typeof input.outlineColor === 'string') style.outlineColor = input.outlineColor;
  if (typeof input.shadow === 'boolean') style.shadow = input.shadow;
  if (typeof input.uppercase === 'boolean') style.uppercase = input.uppercase;
  if (typeof input.lineHeight === 'number') style.lineHeight = clamp(input.lineHeight, 0.9, 3);
  if (typeof input.backgroundColor === 'string') style.backgroundColor = input.backgroundColor;
  if (input.backgroundImage === null || typeof input.backgroundImage === 'string') {
    style.backgroundImage = input.backgroundImage;
  }
  if (input.backgroundVideo === null || typeof input.backgroundVideo === 'string') {
    style.backgroundVideo = input.backgroundVideo;
  }
  if (
    input.transition === 'none' ||
    input.transition === 'fade' ||
    input.transition === 'slide' ||
    input.transition === 'zoom'
  ) {
    style.transition = input.transition;
  }
  if (typeof input.transitionDuration === 'number') {
    style.transitionDuration = clamp(input.transitionDuration, 0, 3000);
  }
  return style;
}

export function isSlideKind(value: unknown): value is SlideKind {
  return (
    value === 'lyrics' ||
    value === 'bible' ||
    value === 'text' ||
    value === 'title' ||
    value === 'image' ||
    value === 'video'
  );
}

export function defaultTitle(kind: SlideKind): string {
  switch (kind) {
    case 'lyrics':
      return 'Lyrics';
    case 'bible':
      return 'Scripture';
    case 'image':
      return 'Image';
    case 'video':
      return 'Video';
    case 'title':
      return 'Title';
    default:
      return 'Text';
  }
}

/** Move an item inside an array, used by drag and drop. */
export function moveItem<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex === toIndex) return items;
  if (fromIndex < 0 || fromIndex >= items.length) return items;
  const next = [...items];
  const [item] = next.splice(fromIndex, 1);
  const bounded = Math.max(0, Math.min(toIndex, next.length));
  next.splice(bounded, 0, item);
  return next;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
