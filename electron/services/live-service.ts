import type { LiveLoadPayload, LiveState, ThemeSettings } from '../../shared/models';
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

  load(payload: LiveLoadPayload): LiveState {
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

function clampIndex(index: number, length: number): number {
  if (!Number.isFinite(index)) return 0;
  return Math.min(Math.max(0, Math.trunc(index)), Math.max(0, length - 1));
}
