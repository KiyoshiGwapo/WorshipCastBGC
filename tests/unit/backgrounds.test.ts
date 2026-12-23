import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BACKGROUND_SCENES,
  DEFAULT_SLIDE_BACKGROUND,
  resolveSlideBackground,
  sanitizeSlideBackground,
} from '../../shared/backgrounds';

const mediaUrl = (fileName: string) =>
  fileName === 'gone.jpg' ? null : `wcmedia://file/${fileName}`;

describe('resolveSlideBackground', () => {
  it('leaves the theme alone by default', () => {
    expect(resolveSlideBackground(DEFAULT_SLIDE_BACKGROUND, mediaUrl)).toBeNull();
  });

  it('shows a plain color without darkening it', () => {
    expect(resolveSlideBackground({ kind: 'color', value: '#14532d', dim: 40 }, mediaUrl)).toEqual({
      color: '#14532d',
      imageUrl: null,
      videoUrl: null,
      dim: 0,
    });
  });

  it('shows a picture or a video from the media library', () => {
    expect(resolveSlideBackground({ kind: 'image', value: 'a.jpg', dim: 30 }, mediaUrl)).toEqual({
      color: '#000000',
      imageUrl: 'wcmedia://file/a.jpg',
      videoUrl: null,
      dim: 30,
    });
    expect(
      resolveSlideBackground({ kind: 'video', value: 'a.mp4', dim: 30 }, mediaUrl)?.videoUrl,
    ).toBe('wcmedia://file/a.mp4');
  });

  it('goes back to the theme when the picture was deleted', () => {
    expect(
      resolveSlideBackground({ kind: 'image', value: 'gone.jpg', dim: 30 }, mediaUrl),
    ).toBeNull();
  });

  it('has a bundled file for every ready-made background', () => {
    expect(BACKGROUND_SCENES.length).toBeGreaterThanOrEqual(6);
    for (const scene of BACKGROUND_SCENES) {
      const url = resolveSlideBackground({ kind: 'scene', value: scene.id, dim: 0 }, mediaUrl);
      expect(fs.existsSync(path.join(process.cwd(), 'public', url?.imageUrl ?? 'none'))).toBe(true);
    }
  });
});

describe('sanitizeSlideBackground', () => {
  it('keeps a valid choice and limits the darkness', () => {
    expect(sanitizeSlideBackground({ kind: 'image', value: 'a.jpg', dim: 500 })).toEqual({
      kind: 'image',
      value: 'a.jpg',
      dim: 80,
    });
  });

  it.each([
    [undefined],
    ['black'],
    [{ kind: 'color', value: 'url(http://evil.example)' }],
    [{ kind: 'scene', value: '../../secret' }],
    [{ kind: 'image', value: '' }],
  ])('uses the default for %j', (input) => {
    expect(sanitizeSlideBackground(input)).toEqual(DEFAULT_SLIDE_BACKGROUND);
  });
});
