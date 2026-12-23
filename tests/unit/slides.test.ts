import { describe, expect, it } from 'vitest';
import {
  createSlide,
  defaultTitle,
  isSlideKind,
  moveItem,
  normalizeSlide,
  normalizeStyle,
} from '../../shared/slides';

describe('createSlide', () => {
  it('fills defaults for the requested kind', () => {
    const slide = createSlide('bible');
    expect(slide.kind).toBe('bible');
    expect(slide.id).toMatch(/^slide-/);
    expect(slide.text).toBe('');
    expect(slide.imagePath).toBeNull();
    expect(slide.style).toEqual({});
  });

  it('keeps an explicitly provided id and title', () => {
    const slide = createSlide('text', { id: 'fixed-id', title: 'Welcome', text: 'Hello' });
    expect(slide.id).toBe('fixed-id');
    expect(slide.title).toBe('Welcome');
    expect(slide.text).toBe('Hello');
  });
});

describe('normalizeSlide', () => {
  it('repairs a partial object', () => {
    const slide = normalizeSlide({ text: 'Only text' });
    expect(slide.kind).toBe('text');
    expect(slide.text).toBe('Only text');
    expect(slide.title).toBe('');
    expect(slide.style).toEqual({});
  });

  it('rejects an unknown kind and empty paths', () => {
    const slide = normalizeSlide({
      // A file from an older version may contain an unknown kind.
      kind: 'sermon' as never,
      imagePath: '',
      videoPath: '',
    });
    expect(slide.kind).toBe('text');
    expect(slide.imagePath).toBeNull();
    expect(slide.videoPath).toBeNull();
  });

  it('returns a fresh slide for junk input', () => {
    expect(normalizeSlide(null).kind).toBe('text');
    expect(normalizeSlide(undefined).id).toMatch(/^slide-/);
  });
});

describe('normalizeStyle', () => {
  it('clamps numeric values into safe ranges', () => {
    const style = normalizeStyle({ fontSize: 999, fontWeight: 10, transitionDuration: -50 });
    expect(style.fontSize).toBe(240);
    expect(style.fontWeight).toBe(100);
    expect(style.transitionDuration).toBe(0);
  });

  it('drops unknown enum values', () => {
    const style = normalizeStyle({ align: 'justify' as never, transition: 'flip' as never });
    expect(style.align).toBeUndefined();
    expect(style.transition).toBeUndefined();
  });
});

describe('slide helpers', () => {
  it('recognises valid kinds', () => {
    expect(isSlideKind('lyrics')).toBe(true);
    expect(isSlideKind('nope')).toBe(false);
  });

  it('uses a readable default title', () => {
    expect(defaultTitle('bible')).not.toBe('');
  });

  it('moves an item without losing data', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  });

  it('ignores out-of-range moves', () => {
    expect(moveItem(['a', 'b'], 5, 0)).toEqual(['a', 'b']);
  });
});
