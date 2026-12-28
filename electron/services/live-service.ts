import type {
  LiveBackground,
  LiveLoadPayload,
  LiveServicePlace,
  LiveState,
  Schedule,
  ThemeSettings,
} from '../../shared/models';
import type { StageAlertRepository } from '../database/repositories/stage-alert-repository';
import { AppError } from '../utils/errors';
import { createLogger } from '../utils/logger';

const log = createLogger('live');

export interface LiveServiceDependencies {
  /** Resolve the theme settings that should be applied to newly loaded slides. */
  getThemeSettings: () => ThemeSettings;
  /** Media URL resolver (managed media file name -> wcmedia:// URL). */
  mediaUrl: (fileName: string) => string | null;
  showReferences: () => boolean;
  stageAlerts: StageAlertRepository;
  /** The background the operator chose for every slide; null keeps the theme background. */
  getBackground: () => LiveBackground | null;
  /** The logo picture chosen in Settings, or null. */
  getLogo?: () => string | null;
}

type LiveListener = (state: LiveState) => void;

/**
 * The single source of truth for what is currently being projected.
 *
 * Windows (projector, stage), the operator preview and LAN clients all read from
 * here; nothing renders slides from its own copy. That is what keeps the projector
 * in sync when a monitor is reconnected or a new window opens mid-service.
 */
export class LiveService {
  private state: LiveState;
  private readonly listeners = new Set<LiveListener>();

  constructor(private readonly deps: LiveServiceDependencies) {
    const activeAlert = this.deps.stageAlerts.getActive();
    this.state = {
      isLive: false,
      isBlack: false,
      isClear: false,
      showLogo: false,
      slides: [],
      index: 0,
      sourceTitle: '',
      sourceType: 'manual',
      sourceId: null,
      stageMessage: activeAlert?.message ?? '',
      stageNotes: '',
      background: this.deps.getBackground(),
      logoUrl: this.deps.getLogo?.() ?? null,
      service: null,
      updatedAt: new Date().toISOString(),
    };
  }

  getState(): LiveState {
    return this.state;
  }

  getThemeSettings(): ThemeSettings {
    return this.deps.getThemeSettings();
  }

  getMediaUrl(fileName: string): string | null {
    return this.deps.mediaUrl(fileName);
  }

  shouldShowReferences(): boolean {
    return this.deps.showReferences();
  }

  /** Subscribe to every state change. Returns an unsubscribe function. */
  subscribe(listener: LiveListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** `service` is given for service items; other content leaves the place where it was. */
  load(payload: LiveLoadPayload, service?: LiveServicePlace): LiveState {
    if (payload.slides.length === 0) {
      throw new AppError('VALIDATION', 'There is nothing to present in that selection.');
    }
    const startIndex = clampIndex(payload.startIndex ?? 0, payload.slides.length);
    this.state = {
      ...this.state,
      isLive: true,
      isBlack: false,
      isClear: false,
      slides: payload.slides,
      index: startIndex,
      sourceTitle: payload.sourceTitle,
      sourceType: payload.sourceType,
      sourceId: payload.sourceId ?? null,
      service: service ?? this.state.service,
    };
    log.info(
      `Loaded ${payload.slides.length} slide(s) from ${payload.sourceType}: ${payload.sourceTitle}`,
    );
    return this.emit();
  }

  next(): LiveState {
    if (this.state.slides.length === 0) return this.emit();
    // Moving forward always restores visibility: an operator expects "next" to
    // bring the projection back after a black screen.
    this.state = {
      ...this.state,
      index: Math.min(this.state.index + 1, this.state.slides.length - 1),
      isBlack: false,
      isClear: false,
    };
    return this.emit();
  }

  previous(): LiveState {
    if (this.state.slides.length === 0) return this.emit();
    this.state = {
      ...this.state,
      index: Math.max(this.state.index - 1, 0),
      isBlack: false,
      isClear: false,
    };
    return this.emit();
  }

  goTo(index: number): LiveState {
    if (this.state.slides.length === 0) {
      throw new AppError('VALIDATION', 'Load a song, passage or presentation first.');
    }
    this.state = {
      ...this.state,
      index: clampIndex(index, this.state.slides.length),
      isBlack: false,
      isClear: false,
    };
    return this.emit();
  }

  setBlack(enabled: boolean): LiveState {
    this.state = { ...this.state, isBlack: enabled, ...(enabled ? { isClear: false } : {}) };
    return this.emit();
  }

  setClear(enabled: boolean): LiveState {
    this.state = { ...this.state, isClear: enabled };
    return this.emit();
  }

  setLogo(enabled: boolean): LiveState {
    this.state = { ...this.state, showLogo: enabled };
    return this.emit();
  }

  /** Restore normal output: clears black and clear-text states. */
  restore(): LiveState {
    this.state = { ...this.state, isBlack: false, isClear: false };
    return this.emit();
  }

  /** End the presentation entirely (used by "Stop" and the Esc shortcut). */
  stop(): LiveState {
    this.state = {
      ...this.state,
      isLive: false,
      isBlack: false,
      isClear: false,
      slides: [],
      index: 0,
      sourceTitle: '',
      sourceId: null,
    };
    return this.emit();
  }

  setStageMessage(message: string): LiveState {
    const clean = message.trim().slice(0, 300);
    if (clean.length === 0) {
      this.deps.stageAlerts.clear();
    } else {
      this.deps.stageAlerts.setActive(clean);
    }
    this.state = { ...this.state, stageMessage: clean };
    return this.emit();
  }

  setStageNotes(notes: string): LiveState {
    this.state = { ...this.state, stageNotes: notes.slice(0, 2000) };
    return this.emit();
  }

  /** Show a newly chosen background or logo at once, without leaving the current slide. */
  refreshLook(): LiveState {
    this.state = {
      ...this.state,
      background: this.deps.getBackground(),
      logoUrl: this.deps.getLogo?.() ?? null,
    };
    return this.emit();
  }

  /**
   * Move past a service item that cannot be shown. The slides stay, but they no longer
   * belong to the current item, so they stop counting as content from the service.
   */
  skipToServicePlace(place: LiveServicePlace): LiveState {
    this.state = { ...this.state, sourceType: 'manual', service: place };
    return this.emit();
  }

  /** Keep the place correct after a service is edited, or drop it when `schedule` is null. */
  refreshServiceSchedule(scheduleId: number, schedule: Schedule | null): LiveState {
    const current = this.state.service;
    if (current?.scheduleId !== scheduleId) return this.state;
    const service = schedule ? refreshServicePlace(current, schedule) : null;
    if (JSON.stringify(service) === JSON.stringify(current)) return this.state;
    this.state = { ...this.state, service };
    return this.emit();
  }

  /** Exposed for tests and for the network layer's initial welcome message. */
  snapshot(): LiveState {
    return this.state;
  }

  private emit(): LiveState {
    this.state = { ...this.state, updatedAt: new Date().toISOString() };
    for (const listener of this.listeners) {
      try {
        listener(this.state);
      } catch (error) {
        log.error('A live state listener failed', error);
      }
    }
    return this.state;
  }
}

/** The operator's place at one item of a service; null when the service does not have it. */
export function buildServicePlace(schedule: Schedule, itemId: string): LiveServicePlace | null {
  const itemIndex = schedule.items.findIndex((item) => item.id === itemId);
  if (itemIndex < 0) return null;
  return placeAt(schedule, itemId, itemIndex, itemIndex + 1);
}

/**
 * The same place in the latest version of the service. If the current item was deleted,
 * the item now at its position is the next one.
 */
export function refreshServicePlace(place: LiveServicePlace, schedule: Schedule): LiveServicePlace {
  return (
    buildServicePlace(schedule, place.itemId) ??
    placeAt(schedule, place.itemId, place.itemIndex, place.itemIndex)
  );
}

function placeAt(
  schedule: Schedule,
  itemId: string,
  itemIndex: number,
  nextIndex: number,
): LiveServicePlace {
  const next = schedule.items[nextIndex];
  return {
    scheduleId: schedule.id,
    scheduleTitle: schedule.title,
    itemId,
    itemIndex,
    itemCount: schedule.items.length,
    nextItem: next ? { id: next.id, type: next.type, title: next.title } : null,
  };
}

function clampIndex(index: number, length: number): number {
  if (!Number.isFinite(index)) return 0;
  return Math.min(Math.max(0, Math.trunc(index)), Math.max(0, length - 1));
}
