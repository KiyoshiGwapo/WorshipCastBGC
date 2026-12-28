import { create } from 'zustand';
import type { LiveState, ScheduleItem } from '@shared/models';
import { api } from '@/services/api';
import { errorMessage, toast } from './app-store';

export const EMPTY_LIVE_STATE: LiveState = {
  isLive: false,
  isBlack: false,
  isClear: false,
  showLogo: false,
  slides: [],
  index: 0,
  sourceTitle: '',
  sourceType: 'manual',
  sourceId: null,
  stageMessage: '',
  stageNotes: '',
  background: null,
  logoUrl: null,
  service: null,
  updatedAt: new Date(0).toISOString(),
};

interface LiveStoreState {
  live: LiveState;
  ready: boolean;
  init: () => Promise<void>;
  apply: (state: LiveState) => void;
  next: () => Promise<void>;
  previous: () => Promise<void>;
  goTo: (index: number) => Promise<void>;
  setBlack: (enabled: boolean) => Promise<void>;
  setClear: (enabled: boolean) => Promise<void>;
  setLogo: (enabled: boolean) => Promise<void>;
  stop: () => Promise<void>;
  loadSong: (id: number) => Promise<void>;
  loadPresentation: (id: number) => Promise<void>;
  loadMedia: (id: number) => Promise<void>;
  loadScheduleItem: (item: ScheduleItem, scheduleId: number) => Promise<void>;
  nextScheduleItem: () => Promise<void>;
  /** True while "Next item" runs, so a second press cannot skip an item. */
  advancingService: boolean;
  loadPassage: (input: {
    book: string;
    chapter: number;
    startVerse: number;
    endVerse: number;
    translation?: string;
  }) => Promise<void>;
  setStageMessage: (message: string) => Promise<void>;
  setStageNotes: (notes: string) => Promise<void>;
}

/**
 * Mirror of the live presentation held by the main process.
 *
 * Commands are sent to main and the returned state is applied; the same state also
 * arrives as an IPC event, so projector, stage and operator never drift apart.
 */
export const useLiveStore = create<LiveStoreState>((set, get) => {
  const run = async (command: () => Promise<LiveState>, failureMessage: string) => {
    try {
      const state = await command();
      set({ live: state, ready: true });
    } catch (error) {
      toast.error(errorMessage(error, failureMessage));
    }
  };

  return {
    live: EMPTY_LIVE_STATE,
    ready: false,

    init: async () => {
      try {
        const state = await api.live.getState();
        set({ live: state, ready: true });
      } catch (error) {
        toast.error(errorMessage(error, 'Could not read the presentation state.'));
      }
    },

    apply: (state) => set({ live: state, ready: true }),

    next: () => run(() => api.live.next(), 'Could not advance the presentation.'),
    previous: () => run(() => api.live.previous(), 'Could not go back a slide.'),
    goTo: (index) => run(() => api.live.goTo(index), 'Could not show that slide.'),
    setBlack: (enabled) =>
      run(() => api.live.setBlack(enabled), 'Could not change the black screen.'),
    setClear: (enabled) => run(() => api.live.setClear(enabled), 'Could not clear the text.'),
    setLogo: (enabled) => run(() => api.live.setLogo(enabled), 'Could not toggle the logo.'),
    stop: () => run(() => api.live.stop(), 'Could not stop the presentation.'),

    loadSong: (id) => run(() => api.live.loadSong(id), 'That song could not be presented.'),
    loadPresentation: (id) =>
      run(() => api.live.loadPresentation(id), 'That presentation could not be presented.'),
    loadMedia: (id) => run(() => api.live.loadMedia(id), 'That media file could not be presented.'),
    loadScheduleItem: (item, scheduleId) =>
      run(
        () => api.live.loadScheduleItem(item, scheduleId),
        'That service item could not be presented.',
      ),
    advancingService: false,
    nextScheduleItem: async () => {
      if (get().advancingService) return;
      set({ advancingService: true });
      await run(() => api.live.nextScheduleItem(), 'The next item could not be presented.');
      set({ advancingService: false });
    },
    loadPassage: (input) =>
      run(() => api.live.loadPassage(input), 'That passage could not be presented.'),

    setStageMessage: (message) =>
      run(() => api.live.setStageMessage(message), 'Could not send the stage message.'),
    setStageNotes: (notes) =>
      run(() => api.live.setStageNotes(notes), 'Could not save the stage notes.'),
  };
});

/** Convenience selectors so components re-render only for what they use. */
export const selectCurrentSlide = (state: LiveStoreState) =>
  state.live.slides[state.live.index] ?? null;

export const selectNextSlide = (state: LiveStoreState) =>
  state.live.slides[state.live.index + 1] ?? null;
