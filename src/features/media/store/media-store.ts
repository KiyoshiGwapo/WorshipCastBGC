import { create } from 'zustand';
import type { MediaAsset, MediaType } from '@shared/models';
import { api } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';

interface MediaState {
  assets: MediaAsset[];
  search: string;
  type: '' | MediaType;
  loading: boolean;
  load: () => Promise<void>;
  setSearch: (value: string) => void;
  setType: (value: '' | MediaType) => void;
  importFiles: () => Promise<void>;
  rescan: () => Promise<void>;
  remove: (id: number) => Promise<void>;
  update: (id: number, patch: { name?: string; category?: string }) => Promise<void>;
}

/** Managed media library state (images and videos copied into the app data folder). */
export const useMediaStore = create<MediaState>((set, get) => ({
  assets: [],
  search: '',
  type: '',
  loading: false,

  load: async () => {
    set({ loading: true });
    try {
      const { search, type } = get();
      const assets = await api.media.list({
        search: search || undefined,
        type: type || undefined,
      });
      set({ assets, loading: false });
    } catch (error) {
      set({ loading: false });
      toast.error(errorMessage(error, 'The media library could not be loaded.'));
    }
  },

  setSearch: (value) => {
    set({ search: value });
    void get().load();
  },

  setType: (value) => {
    set({ type: value });
    void get().load();
  },

  importFiles: async () => {
    try {
      const imported = await api.media.import();
      if (imported.length > 0) {
        toast.success(`Imported ${imported.length} file(s).`);
        await get().load();
      }
    } catch (error) {
      toast.error(errorMessage(error, 'Those files could not be imported.'));
    }
  },

  rescan: async () => {
    try {
      const assets = await api.media.rescan();
      set({ assets });
      const missing = assets.filter((asset) => asset.missing).length;
      toast.info(
        `Library scanned: ${assets.length} file(s)${missing > 0 ? `, ${missing} missing from disk` : ''}.`,
      );
    } catch (error) {
      toast.error(errorMessage(error, 'The media library could not be rescanned.'));
    }
  },

  remove: async (id) => {
    try {
      await api.media.remove(id);
      set((state) => ({ assets: state.assets.filter((asset) => asset.id !== id) }));
      toast.success('Media file deleted.');
    } catch (error) {
      toast.error(errorMessage(error, 'The media file could not be deleted.'));
    }
  },

  update: async (id, patch) => {
    try {
      const updated = await api.media.update(id, patch);
      set((state) => ({
        assets: state.assets.map((asset) => (asset.id === id ? updated : asset)),
      }));
    } catch (error) {
      toast.error(errorMessage(error, 'The media details could not be saved.'));
    }
  },
}));
