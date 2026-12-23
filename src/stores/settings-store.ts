import { create } from 'zustand';
import type {
  AppInfo,
  AppSettings,
  DisplayInfo,
  NetworkStatus,
  ProjectorStatus,
} from '@shared/models';
import { api } from '@/services/api';
import { errorMessage, toast } from './app-store';

interface SettingsState {
  settings: AppSettings | null;
  network: NetworkStatus | null;
  projector: ProjectorStatus | null;
  displays: DisplayInfo[];
  appInfo: AppInfo | null;
  loading: boolean;
  load: () => Promise<void>;
  update: (patch: Partial<AppSettings>) => Promise<void>;
  /** Used by the main-process event subscription. */
  applyNetwork: (status: NetworkStatus) => void;
  applyProjector: (status: ProjectorStatus) => void;
  applyDisplays: (displays: DisplayInfo[]) => void;
  refreshNetwork: () => Promise<void>;
}

/**
 * Application settings, displays, projector status and LAN status.
 * Loaded once when the workspace mounts and kept in sync by IPC events.
 */
export const useSettingsStore = create<SettingsState>((set) => ({
  settings: null,
  network: null,
  projector: null,
  displays: [],
  appInfo: null,
  loading: false,

  load: async () => {
    set({ loading: true });
    try {
      const [settings, network, projector, displays, appInfo] = await Promise.all([
        api.settings.get(),
        api.network.status(),
        api.projector.status(),
        api.app.displays(),
        api.app.info(),
      ]);
      set({ settings, network, projector, displays, appInfo, loading: false });
    } catch (error) {
      set({ loading: false });
      toast.error(errorMessage(error, 'Could not load application settings.'));
    }
  },

  update: async (patch) => {
    try {
      const settings = await api.settings.update(patch);
      set({ settings });
    } catch (error) {
      toast.error(errorMessage(error, 'That setting could not be saved.'));
    }
  },

  applyNetwork: (network) =>
    set(({ settings }) => {
      // The PIN rules and port are shown from settings, so keep them equal to the server.
      // Unchanged settings keep their identity: the Settings page resets its inputs when
      // they change, and this also runs each time a phone connects.
      const current =
        !settings ||
        (settings.remotePin === network.pin &&
          settings.requirePin === network.requirePin &&
          settings.networkPort === network.port &&
          settings.networkEnabled === network.enabled);
      if (current) return { network };
      return {
        network,
        settings: {
          ...settings,
          remotePin: network.pin,
          requirePin: network.requirePin,
          networkPort: network.port,
          networkEnabled: network.enabled,
        },
      };
    }),
  applyProjector: (projector) => set({ projector }),
  applyDisplays: (displays) => set({ displays }),

  refreshNetwork: async () => {
    try {
      const network = await api.network.refresh();
      set({ network });
    } catch (error) {
      toast.error(errorMessage(error, 'The remote control server could not be refreshed.'));
    }
  },
}));
