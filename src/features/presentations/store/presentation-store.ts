import { create } from 'zustand';
import type { Presentation, Slide, SlideKind, SlideStyle } from '@shared/models';
import { createSlide, moveItem, normalizeSlide } from '@shared/slides';
import { api } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';
import { useLiveStore } from '@/stores/presentation-store';

const MAX_HISTORY = 60;

interface PresentationStoreState {
  presentations: Presentation[];
  listLoading: boolean;
  /** A PowerPoint file is being turned into slides. */
  importing: boolean;

  presentation: Presentation | null;
  slides: Slide[];
  selectedSlideId: string | null;
  past: Slide[][];
  future: Slide[][];
  dirty: boolean;
  saving: boolean;

  loadList: () => Promise<void>;
  createPresentation: () => Promise<Presentation | null>;
  importPowerPoint: () => Promise<void>;
  duplicatePresentation: (id: number) => Promise<void>;
  deletePresentation: (id: number) => Promise<void>;

  open: (id: number) => Promise<void>;
  close: () => void;
  selectSlide: (id: string | null) => void;

  setTitle: (title: string) => void;
  updateSlide: (id: string, patch: Partial<Omit<Slide, 'style'>>) => void;
  updateStyle: (id: string, patch: Partial<SlideStyle>) => void;
  addSlide: (kind: SlideKind, init?: Partial<Slide>) => void;
  duplicateSlide: (id: string) => void;
  removeSlide: (id: string) => void;
  moveSlide: (from: number, to: number) => void;

  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;

  save: () => Promise<void>;
  goLive: () => Promise<void>;
}

/**
 * Presentation library + slide editor state.
 *
 * Slides are edited as one document with snapshot-based undo/redo. Every edit marks
 * the document dirty; the editor page autosaves it after a short pause.
 */
export const usePresentationStore = create<PresentationStoreState>((set, get) => ({
  presentations: [],
  listLoading: false,
  importing: false,

  presentation: null,
  slides: [],
  selectedSlideId: null,
  past: [],
  future: [],
  dirty: false,
  saving: false,

  loadList: async () => {
    set({ listLoading: true });
    try {
      const presentations = await api.presentations.list();
      set({ presentations, listLoading: false });
    } catch (error) {
      set({ listLoading: false });
      toast.error(errorMessage(error, 'Presentations could not be loaded.'));
    }
  },

  createPresentation: async () => {
    try {
      const created = await api.presentations.create({
        title: 'Untitled presentation',
        description: '',
        slides: [
          createSlide('title', { text: 'Untitled presentation', title: 'Title' }),
          createSlide('text', { text: 'Add your content here.', title: 'Content' }),
        ],
      });
      await get().loadList();
      return created;
    } catch (error) {
      toast.error(errorMessage(error, 'The presentation could not be created.'));
      return null;
    }
  },

  importPowerPoint: async () => {
    if (get().importing) return;
    set({ importing: true });
    try {
      const created = await api.presentations.importPowerPoint();
      if (created) {
        await get().loadList();
        const count = created.slides.length;
        toast.success(`Imported “${created.title}” with ${count} slide${count === 1 ? '' : 's'}.`);
      }
    } catch (error) {
      toast.error(errorMessage(error, 'That PowerPoint file could not be imported.'));
    } finally {
      set({ importing: false });
    }
  },

  duplicatePresentation: async (id) => {
    try {
      await api.presentations.duplicate(id);
      await get().loadList();
      toast.success('Presentation duplicated.');
    } catch (error) {
      toast.error(errorMessage(error, 'The presentation could not be duplicated.'));
    }
  },

  deletePresentation: async (id) => {
    try {
      await api.presentations.remove(id);
      await get().loadList();
      toast.success('Presentation deleted.');
    } catch (error) {
      toast.error(errorMessage(error, 'The presentation could not be deleted.'));
    }
  },

  open: async (id) => {
    try {
      const presentation = await api.presentations.get(id);
      if (!presentation) {
        toast.error('That presentation no longer exists.');
        return;
      }
      set({
        presentation,
        slides: presentation.slides,
        selectedSlideId: presentation.slides[0]?.id ?? null,
        past: [],
        future: [],
        dirty: false,
      });
    } catch (error) {
      toast.error(errorMessage(error, 'The presentation could not be opened.'));
    }
  },

  close: () =>
    set({
      presentation: null,
      slides: [],
      selectedSlideId: null,
      past: [],
      future: [],
      dirty: false,
    }),

  selectSlide: (id) => set({ selectedSlideId: id }),

  /**

   * Replace the slide list, recording an undo snapshot by default.
   */
  setTitle: (title) => {
    const presentation = get().presentation;
    if (!presentation) return;
    set({ presentation: { ...presentation, title }, dirty: true });
  },

  updateSlide: (id, patch) => {
    commit(get, set, (slides) =>
      slides.map((slide) => (slide.id === id ? normalizeSlide({ ...slide, ...patch }) : slide)),
    );
  },

  updateStyle: (id, patch) => {
    commit(get, set, (slides) =>
      slides.map((slide) =>
        slide.id === id
          ? { ...slide, style: normalizeSlide({ style: { ...slide.style, ...patch } }).style }
          : slide,
      ),
    );
  },

  addSlide: (kind, init) => {
    const slide = createSlide(kind, init);
    commit(get, set, (slides) => [...slides, slide]);
    set({ selectedSlideId: slide.id });
  },

  duplicateSlide: (id) => {
    const slides = get().slides;
    const index = slides.findIndex((slide) => slide.id === id);
    if (index < 0) return;
    const copy = createSlide(slides[index].kind, { ...slides[index], id: undefined });
    commit(get, set, (current) => {
      const next = [...current];
      next.splice(index + 1, 0, copy);
      return next;
    });
    set({ selectedSlideId: copy.id });
  },

  removeSlide: (id) => {
    const slides = get().slides;
    if (slides.length <= 1) {
      toast.warning('A presentation needs at least one slide.');
      return;
    }
    commit(get, set, (current) => current.filter((slide) => slide.id !== id));
    if (get().selectedSlideId === id) {
      set({ selectedSlideId: get().slides[0]?.id ?? null });
    }
  },

  moveSlide: (from, to) => {
    commit(get, set, (slides) => moveItem(slides, from, to));
  },

  undo: () => {
    const { past, slides, future } = get();
    const previous = past[past.length - 1];
    if (!previous) return;
    set({
      slides: previous,
      past: past.slice(0, -1),
      future: [slides, ...future].slice(0, MAX_HISTORY),
      dirty: true,
    });
  },

  redo: () => {
    const { future, slides, past } = get();
    const next = future[0];
    if (!next) return;
    set({
      slides: next,
      future: future.slice(1),
      past: [...past, slides].slice(-MAX_HISTORY),
      dirty: true,
    });
  },

  canUndo: () => get().past.length > 0,
  canRedo: () => get().future.length > 0,

  save: async () => {
    const { presentation, slides } = get();
    if (!presentation) return;
    set({ saving: true });
    try {
      const updated = await api.presentations.update(presentation.id, {
        title: presentation.title,
        slides,
      });
      set({
        presentation: updated,
        slides: updated.slides,
        saving: false,
        dirty: false,
      });
      await get().loadList();
    } catch (error) {
      set({ saving: false });
      toast.error(errorMessage(error, 'The presentation could not be saved.'));
    }
  },

  goLive: async () => {
    const { presentation } = get();
    if (!presentation) return;
    await get().save();
    await useLiveStore.getState().loadPresentation(presentation.id);
  },
}));

/** Internal helper: apply a slide transformation with an undo snapshot. */
function commit(
  get: () => PresentationStoreState,
  set: (partial: Partial<PresentationStoreState>) => void,
  transform: (slides: Slide[]) => Slide[],
): void {
  const { slides, past } = get();
  const next = transform(slides);
  set({
    slides: next,
    past: [...past, slides].slice(-MAX_HISTORY),
    future: [],
    dirty: true,
  });
}
