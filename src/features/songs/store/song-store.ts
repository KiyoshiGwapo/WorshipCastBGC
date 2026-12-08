import { create } from 'zustand';
import type { Song, SongInput } from '@shared/models';
import { api } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';

interface SongState {
  songs: Song[];
  categories: string[];
  search: string;
  category: string;
  selectedId: number | null;
  loading: boolean;
  saving: boolean;

  load: () => Promise<void>;
  setSearch: (value: string) => void;
  setCategory: (value: string) => void;
  select: (id: number | null) => void;
  create: () => Promise<Song | null>;
  update: (id: number, patch: Partial<SongInput>) => Promise<Song | null>;
  remove: (id: number) => Promise<void>;
  duplicate: (id: number) => Promise<void>;
  importSongs: () => Promise<void>;
  exportSong: (id: number) => Promise<void>;
}

/**
 * Song library state. The component layer only reads from here and calls these
 * actions; it never talks to the database itself.
 */
export const useSongStore = create<SongState>((set, get) => ({
  songs: [],
  categories: [],
  search: '',
  category: '',
  selectedId: null,
  loading: false,
  saving: false,

  load: async () => {
    set({ loading: true });
    try {
      const { search, category } = get();
      const [songs, categories] = await Promise.all([
        api.songs.list({ search: search || undefined, category: category || undefined }),
        api.songs.categories(),
      ]);
      set((state) => ({
        songs,
        categories,
        loading: false,
        selectedId:
          state.selectedId && songs.some((song) => song.id === state.selectedId)
            ? state.selectedId
            : (songs[0]?.id ?? null),
      }));
    } catch (error) {
      set({ loading: false });
      toast.error(errorMessage(error, 'The song library could not be loaded.'));
    }
  },

  setSearch: (value) => {
    set({ search: value });
    void get().load();
  },

  setCategory: (value) => {
    set({ category: value });
    void get().load();
  },

  select: (id) => set({ selectedId: id }),

  create: async () => {
    try {
      const song = await api.songs.create({
        title: 'Untitled song',
        sections: [{ id: 'new-verse-1', type: 'verse', label: 'Verse 1', text: '' }],
      });
      set((state) => ({ songs: [song, ...state.songs], selectedId: song.id }));
      toast.success('New song created.');
      return song;
    } catch (error) {
      toast.error(errorMessage(error, 'The song could not be created.'));
      return null;
    }
  },

  update: async (id, patch) => {
    set({ saving: true });
    try {
      const song = await api.songs.update(id, patch);
      set((state) => ({
        songs: state.songs.map((entry) => (entry.id === id ? song : entry)),
        saving: false,
      }));
      return song;
    } catch (error) {
      set({ saving: false });
      toast.error(errorMessage(error, 'The song could not be saved.'));
      return null;
    }
  },

  remove: async (id) => {
    try {
      await api.songs.remove(id);
      set((state) => ({
        songs: state.songs.filter((song) => song.id !== id),
        selectedId: state.selectedId === id ? null : state.selectedId,
      }));
      toast.success('Song deleted.');
      await get().load();
    } catch (error) {
      toast.error(errorMessage(error, 'The song could not be deleted.'));
    }
  },

  duplicate: async (id) => {
    try {
      const song = await api.songs.duplicate(id);
      await get().load();
      set({ selectedId: song.id });
      toast.success('Song duplicated.');
    } catch (error) {
      toast.error(errorMessage(error, 'The song could not be duplicated.'));
    }
  },

  importSongs: async () => {
    try {
      const result = await api.songs.importFile();
      if (!result.fileName) return;
      await get().load();
      toast.success(
        `Imported ${result.imported} song(s)${result.skipped > 0 ? `, skipped ${result.skipped}` : ''}.`,
      );
    } catch (error) {
      toast.error(errorMessage(error, 'The song file could not be imported.'));
    }
  },

  exportSong: async (id) => {
    try {
      const path = await api.songs.exportFile(id);
      if (path) toast.success(`Song exported to ${path}`);
    } catch (error) {
      toast.error(errorMessage(error, 'The song could not be exported.'));
    }
  },
}));
