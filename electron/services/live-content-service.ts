import type {
  LiveLoadPayload,
  LiveSlide,
  LiveState,
  ScheduleItem,
  ThemeSettings,
} from '../../shared/models';
import { formatPassageReference } from '../../shared/text';
import type { MediaService } from './media-service';
import type { BibleService } from './bible-service';
import { buildServicePlace, refreshServicePlace, type LiveService } from './live-service';
import type { SettingsService } from './settings-service';
import type { SongService } from './song-service';
import type { ThemeService } from './theme-service';
import type { PresentationRepository } from '../database/repositories/presentation-repository';
import type { ScheduleRepository } from '../database/repositories/schedule-repository';
import {
  announcementToLiveSlide,
  mediaToLiveSlide,
  passageToLiveSlides,
  presentationToLiveSlides,
  songToLiveSlides,
  type SlideBuildOptions,
} from '../../shared/slide-builder';
import { AppError } from '../utils/errors';
import { createLogger } from '../utils/logger';

const log = createLogger('live-content');

type ScheduleReader = Pick<ScheduleRepository, 'findById'>;

export interface LiveContentDependencies {
  songs: SongService;
  bible: BibleService;
  presentations: PresentationRepository;
  media: MediaService;
  themes: ThemeService;
  live: LiveService;
  settings: SettingsService;
}

/**
 * Turns stored content into a live presentation.
 *
 * This is the only place that knows how songs, scripture, presentations, media and
 * announcements become slides, which keeps the IPC handlers thin.
 */
export class LiveContentService {
  constructor(private readonly deps: LiveContentDependencies) {}

  loadSong(id: number): LiveLoadPayload {
    const song = this.deps.songs.get(id);
    return this.buildSongPayload(song.id);
  }

  buildSongPayload(songId: number): LiveLoadPayload {
    const song = this.deps.songs.get(songId);
    const options = this.buildOptions(song.themeId);
    const slides = songToLiveSlides(song, options);
    if (slides.length === 0) {
      throw new AppError('VALIDATION', 'This song has no lyrics to present yet.');
    }
    return {
      sourceType: 'song',
      sourceId: song.id,
      sourceTitle: song.title,
      slides,
    };
  }

  loadPassage(input: {
    book: string;
    chapter: number;
    startVerse: number;
    endVerse: number;
    translation?: string;
  }): LiveLoadPayload {
    const passage = this.deps.bible.passage(input);
    const slides = passageToLiveSlides(passage, this.buildOptions(null));
    if (slides.length === 0) {
      throw new AppError('NOT_FOUND', 'That passage produced no slides.');
    }
    const reference = formatPassageReference(
      passage.book,
      passage.chapter,
      passage.startVerse,
      passage.endVerse,
    );
    return {
      sourceType: 'bible',
      sourceId: null,
      sourceTitle: `${reference} (${passage.translation})`,
      slides,
    };
  }

  loadPresentation(id: number): LiveLoadPayload {
    const presentation = this.deps.presentations.findById(id);
    if (!presentation) {
      throw new AppError('NOT_FOUND', 'That presentation no longer exists.');
    }
    const slides = presentationToLiveSlides(presentation, this.buildOptions(null));
    if (slides.length === 0) {
      throw new AppError('VALIDATION', 'This presentation has no slides yet.');
    }
    return {
      sourceType: 'presentation',
      sourceId: presentation.id,
      sourceTitle: presentation.title,
      slides,
    };
  }

  loadMedia(id: number): LiveLoadPayload {
    const asset = this.deps.media.get(id);
    if (asset.missing) {
      throw new AppError(
        'MEDIA_MISSING',
        `"${asset.name}" is missing from the media folder. Re-import the file and try again.`,
      );
    }
    const slide = mediaToLiveSlide(asset, this.buildOptions(null, [asset.fileName]));
    return {
      sourceType: 'media',
      sourceId: asset.id,
      sourceTitle: asset.name,
      slides: [slide],
    };
  }

  buildAnnouncementPayload(text: string, title = 'Announcement'): LiveLoadPayload {
    const slides = announcementToLiveSlide(text, this.buildOptions(null));
    if (slides.length === 0) {
      throw new AppError('VALIDATION', 'Write the announcement text first.');
    }
    return { sourceType: 'manual', sourceId: null, sourceTitle: title, slides };
  }

  /**
   * Resolve one service item into a live payload.
   * A broken reference (deleted song, missing file) returns an error instead of
   * throwing, so the schedule panel can mark just that item.
   */
  resolveScheduleItem(item: ScheduleItem): {
    item: ScheduleItem;
    payload: LiveLoadPayload | null;
    error: string | null;
  } {
    try {
      switch (item.type) {
        case 'song': {
          if (item.refId === null)
            throw new AppError('VALIDATION', 'This item has no song attached.');
          const payload = this.buildSongPayload(item.refId);
          return { item, payload: { ...payload, sourceType: 'schedule' }, error: null };
        }
        case 'presentation': {
          if (item.refId === null) {
            throw new AppError('VALIDATION', 'This item has no presentation attached.');
          }
          const payload = this.loadPresentation(item.refId);
          return { item, payload: { ...payload, sourceType: 'schedule' }, error: null };
        }
        case 'media': {
          if (item.refId === null)
            throw new AppError('VALIDATION', 'This item has no media attached.');
          const payload = this.loadMedia(item.refId);
          return { item, payload: { ...payload, sourceType: 'schedule' }, error: null };
        }
        case 'bible': {
          const payload = this.resolveBibleItem(item);
          return { item, payload: { ...payload, sourceType: 'schedule' }, error: null };
        }
        case 'announcement': {
          const payload = this.buildAnnouncementPayload(item.detail || item.note, item.title);
          return { item, payload: { ...payload, sourceType: 'schedule' }, error: null };
        }
        default:
          throw new AppError('VALIDATION', 'Unknown service item type.');
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'This item could not be loaded.';
      log.warn(`Schedule item "${item.title}" could not be resolved: ${message}`);
      return { item, payload: null, error: message };
    }
  }

  /** Take one service item live and remember the operator's place in the service. */
  loadScheduleItem(schedules: ScheduleReader, item: ScheduleItem, scheduleId: number): LiveState {
    const resolved = this.resolveScheduleItem(item);
    if (!resolved.payload) {
      throw new AppError('NOT_FOUND', resolved.error ?? 'That service item could not be loaded.');
    }
    const schedule = schedules.findById(scheduleId);
    const place = schedule ? buildServicePlace(schedule, item.id) : null;
    // An item that is not saved yet has no place, so it must not count as the old item.
    if (!place) return this.deps.live.load({ ...resolved.payload, sourceType: 'manual' });
    return this.deps.live.load(resolved.payload, place);
  }

  /** Show the item after the current place, reading the saved service. */
  nextScheduleItem(schedules: ScheduleReader): LiveState {
    const current = this.deps.live.getState().service;
    if (!current) {
      throw new AppError('NOT_FOUND', 'First press Go Live on an item from a service.');
    }
    const schedule = schedules.findById(current.scheduleId);
    if (!schedule) {
      this.deps.live.refreshServiceSchedule(current.scheduleId, null);
      throw new AppError('NOT_FOUND', 'That service was deleted.');
    }
    const nextId = refreshServicePlace(current, schedule).nextItem?.id;
    const item = schedule.items.find((entry) => entry.id === nextId);
    const place = item ? buildServicePlace(schedule, item.id) : null;
    if (!item || !place) {
      this.deps.live.refreshServiceSchedule(schedule.id, schedule);
      throw new AppError('NOT_FOUND', 'This is the last item in this service.');
    }

    const resolved = this.resolveScheduleItem(item);
    if (!resolved.payload) {
      // Move on anyway, so one broken item cannot trap the operator.
      this.deps.live.skipToServicePlace(place);
      const advice = place.nextItem
        ? 'Press Next item again to go to the one after it.'
        : 'It is the last item in this service.';
      throw new AppError(
        'NOT_FOUND',
        `"${item.title}" could not be shown. ${resolved.error} ${advice}`,
      );
    }
    return this.deps.live.load(resolved.payload, place);
  }

  /** Bible items store their reference in `detail`, e.g. "John 3:16-18". */
  private resolveBibleItem(item: ScheduleItem): LiveLoadPayload {
    const translation = this.deps.settings.get().defaultBibleTranslation;
    // Never show a different translation than the saved default. A clear error is
    // better than scripture on screen that the operator did not choose.
    if (!this.deps.bible.translations().some((entry) => entry.id === translation)) {
      throw new AppError(
        'NOT_FOUND',
        `The default Bible translation (${translation}) is not installed. Import it again, or choose another default translation in Settings.`,
      );
    }
    const passage = this.deps.bible.parseReference(item.detail, translation);
    if (!passage) {
      throw new AppError(
        'NOT_FOUND',
        `The reference "${item.detail}" could not be found in the local Bible database.`,
      );
    }
    const slides = passageToLiveSlides(passage, this.buildOptions(null));
    const reference = formatPassageReference(
      passage.book,
      passage.chapter,
      passage.startVerse,
      passage.endVerse,
    );
    return {
      sourceType: 'bible',
      sourceId: null,
      sourceTitle: `${reference} (${passage.translation})`,
      slides,
    };
  }

  private buildOptions(themeId: number | null, extraSlides: string[] = []): SlideBuildOptions {
    const theme: ThemeSettings = this.deps.themes.resolveSettings(themeId);
    const settings = this.deps.settings.get();
    return {
      theme,
      showReferences: settings.showReferences,
      mediaUrl: (fileName: string) => this.resolveMediaUrl(fileName, extraSlides),
    };
  }

  private resolveMediaUrl(fileName: string, alreadyChecked: string[]): string | null {
    if (alreadyChecked.includes(fileName)) return this.deps.media.url(fileName);
    return this.deps.media.exists(fileName) ? this.deps.media.url(fileName) : null;
  }

  /** Load a pre-built payload and update the live state in one step. */
  present(payload: LiveLoadPayload): void {
    this.deps.live.load(payload);
  }

  /** Used by the schedule module to preview an item without going live. */
  previewSlides(item: ScheduleItem): LiveSlide[] {
    const resolved = this.resolveScheduleItem(item);
    return resolved.payload?.slides ?? [];
  }
}
