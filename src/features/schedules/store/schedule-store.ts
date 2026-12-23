import { create } from 'zustand';
import type { Schedule, ScheduleItem } from '@shared/models';
import { moveItem } from '@shared/slides';
import { api } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';
import { useLiveStore } from '@/stores/presentation-store';
import { todayIso } from '@/utils/format';

export function createScheduleItemId(): string {
  return `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

interface ScheduleState {
  schedules: Schedule[];
  selectedId: number | null;
  draft: Schedule | null;
  dirty: boolean;
  saving: boolean;

  loadList: () => Promise<void>;
  open: (id: number) => Promise<void>;
  close: () => void;
  createSchedule: () => Promise<void>;
  duplicate: (id: number) => Promise<void>;
  remove: (id: number) => Promise<void>;
  save: () => Promise<void>;

  setTitle: (title: string) => void;
  setDate: (date: string) => void;
  addItem: (item: Omit<ScheduleItem, 'id'>) => void;
  updateItem: (id: string, patch: Partial<ScheduleItem>) => void;
  removeItem: (id: string) => void;
  moveItem: (from: number, to: number) => void;
  presentItem: (item: ScheduleItem) => Promise<void>;
}

/**
 * Service planner state: the list of saved services plus the one being edited.
 * Items keep their order in the schedule's `items` array.
 */
export const useScheduleStore = create<ScheduleState>((set, get) => ({
  schedules: [],
  selectedId: null,
  draft: null,
  dirty: false,
  saving: false,

  loadList: async () => {
    try {
      const schedules = await api.schedules.list();
      set({ schedules });
    } catch (error) {
      toast.error(errorMessage(error, 'Service schedules could not be loaded.'));
    }
  },

  open: async (id) => {
    try {
      const schedule = await api.schedules.get(id);
      if (!schedule) {
        toast.error('That service schedule no longer exists.');
        return;
      }
      set({ draft: schedule, selectedId: id, dirty: false });
    } catch (error) {
      toast.error(errorMessage(error, 'The service schedule could not be opened.'));
    }
  },

  close: () => set({ draft: null, selectedId: null, dirty: false }),

  createSchedule: async () => {
    try {
      const created = await api.schedules.create({
        title: 'Sunday Service',
        serviceDate: todayIso(),
        items: [],
      });
      await get().loadList();
      set({ draft: created, selectedId: created.id, dirty: false });
      toast.success('Service schedule created.');
    } catch (error) {
      toast.error(errorMessage(error, 'The service schedule could not be created.'));
    }
  },

  duplicate: async (id) => {
    try {
      const copy = await api.schedules.duplicate(id);
      await get().loadList();
      set({ draft: copy, selectedId: copy.id, dirty: false });
    } catch (error) {
      toast.error(errorMessage(error, 'The service schedule could not be duplicated.'));
    }
  },

  remove: async (id) => {
    try {
      await api.schedules.remove(id);
      set((state) => ({
        schedules: state.schedules.filter((schedule) => schedule.id !== id),
        selectedId: state.selectedId === id ? null : state.selectedId,
        draft: state.selectedId === id ? null : state.draft,
      }));
      toast.success('Service schedule deleted.');
    } catch (error) {
      toast.error(errorMessage(error, 'The service schedule could not be deleted.'));
    }
  },

  save: async () => {
    const draft = get().draft;
    if (!draft) return;
    set({ saving: true });
    try {
      const saved = await api.schedules.update(draft.id, {
        title: draft.title,
        serviceDate: draft.serviceDate,
        items: draft.items,
      });
      // Edits made while the save was running stay, and are saved on the next round.
      set(
        get().draft === draft ? { draft: saved, dirty: false, saving: false } : { saving: false },
      );
      await get().loadList();
    } catch (error) {
      set({ saving: false });
      toast.error(errorMessage(error, 'The service schedule could not be saved.'));
    }
  },

  setTitle: (title) => {
    const draft = get().draft;
    if (!draft) return;
    set({ draft: { ...draft, title }, dirty: true });
  },

  setDate: (serviceDate) => {
    const draft = get().draft;
    if (!draft) return;
    set({ draft: { ...draft, serviceDate }, dirty: true });
  },

  addItem: (item) => {
    const draft = get().draft;
    if (!draft) return;
    set({
      draft: { ...draft, items: [...draft.items, { ...item, id: createScheduleItemId() }] },
      dirty: true,
    });
  },

  updateItem: (id, patch) => {
    const draft = get().draft;
    if (!draft) return;
    set({
      draft: {
        ...draft,
        items: draft.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      },
      dirty: true,
    });
  },

  removeItem: (id) => {
    const draft = get().draft;
    if (!draft) return;
    set({ draft: { ...draft, items: draft.items.filter((item) => item.id !== id) }, dirty: true });
  },

  moveItem: (from, to) => {
    const draft = get().draft;
    if (!draft) return;
    set({ draft: { ...draft, items: moveItem(draft.items, from, to) }, dirty: true });
  },

  presentItem: async (item) => {
    const draft = get().draft;
    if (!draft) return;
    // "Next item" reads the saved service. A failed save shows its own message and the
    // item still goes live.
    if (get().dirty) await get().save();
    await useLiveStore.getState().loadScheduleItem(item, draft.id);
  },
}));
