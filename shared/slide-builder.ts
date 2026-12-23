import type {
  BiblePassage,
  LiveSlide,
  MediaAsset,
  Presentation,
  Slide,
  Song,
  ThemeSettings,
} from './models';
import { mergeThemeSettings } from './themes';
import { formatPassageReference, paginateText } from './text';

/**
 * Converts stored content (songs, scripture, presentations, media) into the single
 * `LiveSlide` shape that the projector, stage monitor and remote control render.
 *
 * Every function here is pure: media URLs are supplied by the caller, which keeps
 * this module testable without Electron or a filesystem.
 */
export interface SlideBuildOptions {
  theme: ThemeSettings;
  /** Turn a managed media file name into a renderable URL, or null when missing. */
  mediaUrl?: (fileName: string) => string | null;
  showReferences?: boolean;
}

export function songToLiveSlides(song: Song, options: SlideBuildOptions): LiveSlide[] {
  const slides: LiveSlide[] = [];
  const maxLines = options.theme.maxLinesPerSlide;
  const themeBackground = resolveThemeBackground(options);

  for (const section of song.sections) {
    const pages = paginateText(section.text, { maxLines });
    pages.forEach((page, pageIndex) => {
      const label =
        pages.length > 1 ? `${section.label} (${pageIndex + 1}/${pages.length})` : section.label;
      slides.push({
        id: `${song.id}-${section.id}-${pageIndex}`,
        kind: 'lyrics',
        label,
        text: page,
        reference: '',
        imageUrl: song.defaultBackground
          ? (options.mediaUrl?.(song.defaultBackground) ?? themeBackground.imageUrl)
          : themeBackground.imageUrl,
        videoUrl: themeBackground.videoUrl,
        style: { ...options.theme },
        ownBackground: mediaFound(song.defaultBackground, options),
      });
    });
  }

  return slides;
}

export function passageToLiveSlides(
  passage: BiblePassage,
  options: SlideBuildOptions,
): LiveSlide[] {
  const slides: LiveSlide[] = [];
  const showReferences = options.showReferences !== false;
  const themeBackground = resolveThemeBackground(options);

  for (const verse of passage.verses) {
    const reference = formatPassageReference(verse.book, verse.chapter, verse.verse, verse.verse);
    const pages = paginateText(verse.text, { maxLines: options.theme.maxLinesPerSlide });
    pages.forEach((page, pageIndex) => {
      slides.push({
        id: `bible-${passage.translation}-${verse.book}-${verse.chapter}-${verse.verse}-${pageIndex}`,
        kind: 'bible',
        label: reference,
        text: page,
        reference: showReferences ? `${reference} (${passage.translation})` : '',
        imageUrl: themeBackground.imageUrl,
        videoUrl: themeBackground.videoUrl,
        style: { ...options.theme },
      });
    });
  }

  return slides;
}

export function presentationToLiveSlides(
  presentation: Presentation,
  options: SlideBuildOptions,
): LiveSlide[] {
  return presentation.slides.map((slide) => presentationSlideToLiveSlide(slide, options));
}

export function presentationSlideToLiveSlide(slide: Slide, options: SlideBuildOptions): LiveSlide {
  const style = mergeThemeSettings(options.theme, slide.style);
  const themeBackground = resolveThemeBackground(options);
  return {
    id: `${slide.id}`,
    kind: slide.kind,
    label: slide.title || slide.reference || 'Slide',
    text: slide.text,
    reference: options.showReferences === false ? '' : slide.reference,
    imageUrl: slide.imagePath
      ? (options.mediaUrl?.(slide.imagePath) ?? themeBackground.imageUrl)
      : themeBackground.imageUrl,
    videoUrl: slide.videoPath
      ? (options.mediaUrl?.(slide.videoPath) ?? themeBackground.videoUrl)
      : themeBackground.videoUrl,
    style,
    ownBackground:
      slide.style.backgroundColor !== undefined ||
      mediaFound(slide.imagePath, options) ||
      mediaFound(slide.videoPath, options),
  };
}

export function mediaToLiveSlide(asset: MediaAsset, options: SlideBuildOptions): LiveSlide {
  const url = options.mediaUrl?.(asset.fileName) ?? null;
  return {
    id: `media-${asset.id}`,
    kind: asset.type === 'video' ? 'video' : 'image',
    label: asset.name,
    text: '',
    reference: '',
    imageUrl: asset.type === 'image' ? url : null,
    videoUrl: asset.type === 'video' ? url : null,
    style: { ...options.theme },
    ownBackground: true,
  };
}

function mediaFound(fileName: string | null, options: SlideBuildOptions): boolean {
  return Boolean(fileName && options.mediaUrl?.(fileName));
}

/** Resolve the theme's background media once per slide list. */
function resolveThemeBackground(options: SlideBuildOptions): {
  imageUrl: string | null;
  videoUrl: string | null;
} {
  const { theme, mediaUrl } = options;
  return {
    imageUrl: theme.backgroundImage ? (mediaUrl?.(theme.backgroundImage) ?? null) : null,
    videoUrl: theme.backgroundVideo ? (mediaUrl?.(theme.backgroundVideo) ?? null) : null,
  };
}

/** Build the slide list for one service item (used by the schedule panel). */
export function announcementToLiveSlide(text: string, options: SlideBuildOptions): LiveSlide[] {
  const pages = paginateText(text, { maxLines: options.theme.maxLinesPerSlide });
  return pages.map((page, index) => ({
    id: `announcement-${index}`,
    kind: 'text',
    label: index === 0 ? 'Announcement' : `Announcement (${index + 1}/${pages.length})`,
    text: page,
    reference: '',
    imageUrl: null,
    videoUrl: null,
    style: { ...options.theme },
  }));
}
