import { describe, expect, it } from 'vitest';
import type { BiblePassage, MediaAsset, Song } from '../../shared/models';
import { DEFAULT_THEME_SETTINGS } from '../../shared/themes';
import {
  announcementToLiveSlide,
  mediaToLiveSlide,
  passageToLiveSlides,
  presentationSlideToLiveSlide,
  songToLiveSlides,
} from '../../shared/slide-builder';
import { createSlide } from '../../shared/slides';

const theme = {
  ...DEFAULT_THEME_SETTINGS,
  maxLinesPerSlide: 2,
  backgroundImage: 'bg.jpg',
  backgroundVideo: null,
};

const mediaUrl = (fileName: string) => `wcmedia://file/${fileName}`;

const song: Song = {
  id: 7,
  title: 'Test Song',
  author: 'Nobody',
  copyright: 'Public domain',
  ccliNumber: null,
  category: 'Worship',
  notes: '',
  songKey: 'G',
  tempo: '72',
  sections: [
    { id: 's1', type: 'verse', label: 'Verse 1', text: 'line a\nline b' },
    { id: 's2', type: 'chorus', label: 'Chorus', text: 'chorus one\nchorus two\nchorus three' },
  ],
  defaultBackground: null,
  themeId: null,
  isSample: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const passage: BiblePassage = {
  translation: 'KJV',
  book: 'John',
  chapter: 3,
  startVerse: 16,
  endVerse: 17,
  verses: [
    { id: 1, translation: 'KJV', book: 'John', chapter: 3, verse: 16, text: 'For God so loved' },
    { id: 2, translation: 'KJV', book: 'John', chapter: 3, verse: 17, text: 'For God sent not' },
  ],
};

describe('songToLiveSlides', () => {
  it('paginates each section using the theme line limit', () => {
    const slides = songToLiveSlides(song, { theme, mediaUrl });
    // Verse 1 fits in one slide, the chorus needs two (3 lines, max 2).
    expect(slides).toHaveLength(3);
    expect(slides[0].text).toBe('line a\nline b');
    expect(slides[1].text).toBe('chorus one\nchorus two');
    expect(slides[1].label).toBe('Chorus (1/2)');
    expect(slides[2].label).toBe('Chorus (2/2)');
  });

  it('applies the theme background image when the song has none', () => {
    const slides = songToLiveSlides(song, { theme, mediaUrl });
    expect(slides[0].imageUrl).toBe('wcmedia://file/bg.jpg');
  });

  it('prefers the song default background', () => {
    const slides = songToLiveSlides(
      { ...song, defaultBackground: 'song-bg.png' },
      { theme, mediaUrl },
    );
    expect(slides[0].imageUrl).toBe('wcmedia://file/song-bg.png');
  });

  it('falls back to the theme background when the song background is missing', () => {
    const slides = songToLiveSlides(
      { ...song, defaultBackground: 'gone.png' },
      {
        theme,
        mediaUrl: (fileName) => (fileName === 'gone.png' ? null : `wcmedia://file/${fileName}`),
      },
    );
    expect(slides[0].imageUrl).toBe('wcmedia://file/bg.jpg');
  });
});

describe('passageToLiveSlides', () => {
  it('creates one slide per verse with a reference', () => {
    const slides = passageToLiveSlides(passage, { theme, mediaUrl, showReferences: true });
    expect(slides).toHaveLength(2);
    expect(slides[0].label).toBe('John 3:16');
    expect(slides[0].reference).toBe('John 3:16 (KJV)');
    expect(slides[1].reference).toBe('John 3:17 (KJV)');
  });

  it('hides references when disabled', () => {
    const slides = passageToLiveSlides(passage, { theme, mediaUrl, showReferences: false });
    expect(slides.every((slide) => slide.reference === '')).toBe(true);
  });
});

describe('presentationSlideToLiveSlide', () => {
  it('merges slide overrides onto the theme', () => {
    const slide = createSlide('text', {
      title: 'Welcome',
      text: 'Hello church',
      style: { fontSize: 120, color: '#ff0000' },
    });
    const live = presentationSlideToLiveSlide(slide, { theme, mediaUrl });
    expect(live.label).toBe('Welcome');
    expect(live.style.fontSize).toBe(120);
    expect(live.style.color).toBe('#ff0000');
    expect(live.style.fontFamily).toBe(theme.fontFamily);
  });

  it('resolves slide media and falls back to the theme background', () => {
    const withImage = presentationSlideToLiveSlide(
      createSlide('image', { imagePath: 'photo.jpg' }),
      { theme, mediaUrl },
    );
    expect(withImage.imageUrl).toBe('wcmedia://file/photo.jpg');

    const missing = presentationSlideToLiveSlide(
      createSlide('image', { imagePath: 'missing.jpg' }),
      { theme, mediaUrl: () => null },
    );
    expect(missing.imageUrl).toBeNull();
  });
});

describe('mediaToLiveSlide', () => {
  const asset: MediaAsset = {
    id: 3,
    name: 'Sunset',
    fileName: 'sunset.jpg',
    type: 'image',
    mimeType: 'image/jpeg',
    sizeBytes: 1024,
    width: 1920,
    height: 1080,
    category: 'Backgrounds',
    missing: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  };

  it('maps image media to imageUrl', () => {
    const slide = mediaToLiveSlide(asset, { theme, mediaUrl });
    expect(slide.kind).toBe('image');
    expect(slide.imageUrl).toBe('wcmedia://file/sunset.jpg');
    expect(slide.videoUrl).toBeNull();
  });

  it('maps video media to videoUrl', () => {
    const slide = mediaToLiveSlide(
      { ...asset, type: 'video', fileName: 'loop.mp4' },
      { theme, mediaUrl },
    );
    expect(slide.kind).toBe('video');
    expect(slide.videoUrl).toBe('wcmedia://file/loop.mp4');
    expect(slide.imageUrl).toBeNull();
  });
});

describe('announcementToLiveSlide', () => {
  it('paginates announcements', () => {
    const slides = announcementToLiveSlide('one\ntwo\nthree', { theme, mediaUrl });
    expect(slides).toHaveLength(2);
    expect(slides[0].label).toBe('Announcement');
    expect(slides[1].label).toBe('Announcement (2/2)');
  });
});

describe('slides with their own background', () => {
  it('marks only slides that choose their own picture or color', () => {
    const options = { theme, mediaUrl };
    expect(songToLiveSlides(song, options)[0].ownBackground).toBeFalsy();
    expect(
      songToLiveSlides({ ...song, defaultBackground: 'song.jpg' }, options)[0].ownBackground,
    ).toBe(true);
    const plain = createSlide('text', { text: 'Hello' });
    expect(presentationSlideToLiveSlide(plain, options).ownBackground).toBeFalsy();
    expect(
      presentationSlideToLiveSlide({ ...plain, imagePath: 'photo.jpg' }, options).ownBackground,
    ).toBe(true);
    expect(
      presentationSlideToLiveSlide({ ...plain, style: { backgroundColor: '#112233' } }, options)
        .ownBackground,
    ).toBe(true);
  });

  it('lets the chosen background replace a picture that is missing', () => {
    const slide = { ...createSlide('text', { text: 'Hello' }), imagePath: 'gone.jpg' };
    expect(presentationSlideToLiveSlide(slide, { theme, mediaUrl: () => null }).ownBackground).toBe(
      false,
    );
  });
});
