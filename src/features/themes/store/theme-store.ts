import { create } from 'zustand';
import type { Theme, ThemeSettings } from '@shared/models';
import { DEFAULT_THEME_SETTINGS } from '@shared/themes';
import { api } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';
import { useSettingsStore } from '@/stores/settings-store';

interface ThemeState {
  themes: Theme[];
  selectedId: number | null;
  name: string;
  settings: ThemeSettings;
  loading: boolean;
  saving: boolean;
  dirty: boolean;

  load: () => Promise<void>;
  select: (id: number) => void;
  createTheme: () => Promise<void>;
  save: () => Promise<void>;
  duplicate: (id: number) => Promise<void>;
  remove: (id: number) => Promise<void>;
  setDefault: (id: number) => Promise<void>;
  update: (patch: Partial<ThemeSettings>) => void;
  setName: (name: string) => void;
}

const EMPTY_SETTINGS: ThemeSettings = { ...DEFAULT_THEME_SETTINGS };

/** Theme library plus the theme currently being edited. */
export const useThemeStore = create<ThemeState>((set, get) => ({
  themes: [],
  selectedId: null,
  name: '',
  settings: EMPTY_SETTINGS,
  loading: false,
  saving: false,
  dirty: false,

  load: async () => {
    set({ loading: true });
    try {
      const themes = await api.themes.list();
      const currentId = get().selectedId;
      const selected =
        themes.find((theme) => theme.id === currentId) ??
        themes.find((theme) => theme.isDefault) ??
        themes[0] ??
        null;
      set({
        themes,
        loading: false,
        selectedId: selected?.id ?? null,
        name: selected?.name ?? '',
        settings: selected ? { ...selected.settings } : EMPTY_SETTINGS,
        dirty: false,
      });
    } catch (error) {
      set({ loading: false });
      toast.error(errorMessage(error, 'Themes could not be loaded.'));
    }
  },

  select: (id) => {
    const theme = get().themes.find((entry) => entry.id === id);
    if (!theme) return;
    set({ selectedId: id, name: theme.name, settings: { ...theme.settings }, dirty: false });
  },

  createTheme: async () => {
    try {
      const created = await api.themes.create({
        name: `Theme ${get().themes.length + 1}`,
        settings: { ...get().settings },
      });
      await get().load();
      get().select(created.id);
      toast.success('Theme created.');
    } catch (error) {
      toast.error(errorMessage(error, 'The theme could not be created.'));
    }
  },

  save: async () => {
    const { selectedId, themes, name, settings } = get();
    const theme = themes.find((entry) => entry.id === selectedId);
    if (!theme) return;
    if (theme.isBuiltIn) {
      toast.warning('Built-in themes are read-only. Duplicate the theme to customise it.');
      return;
    }
    set({ saving: true });
    try {
      await api.themes.update(theme.id, { name: name.trim() || theme.name, settings });
      await get().load();
      toast.success('Theme saved.');
    } catch (error) {
      set({ saving: false });
      toast.error(errorMessage(error, 'The theme could not be saved.'));
    }
  },

  duplicate: async (id) => {
    try {
      const copy = await api.themes.duplicate(id);
      await get().load();
      get().select(copy.id);
      toast.success('Theme duplicated — edit the copy freely.');
    } catch (error) {
      toast.error(errorMessage(error, 'The theme could not be duplicated.'));
    }
  },

  remove: async (id) => {
    try {
      await api.themes.remove(id);
      set({ selectedId: null });
      await get().load();
      toast.success('Theme deleted.');
    } catch (error) {
      toast.error(errorMessage(error, 'The theme could not be deleted.'));
    }
  },

  setDefault: async (id) => {
    try {
      await api.themes.setDefault(id);
      await useSettingsStore.getState().update({ defaultThemeId: id });
      await get().load();
      toast.success('Default theme updated.');
    } catch (error) {
      toast.error(errorMessage(error, 'The default theme could not be changed.'));
    }
  },

  update: (patch) => {
    set((state) => ({ settings: { ...state.settings, ...patch }, dirty: true }));
  },

  setName: (name) => set({ name, dirty: true }),
}));
