import { useEffect, type ReactNode } from 'react';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';
import { api, isDesktopRuntime } from '@/services/api';
import { useLiveStore } from '@/stores/presentation-store';
import { useSettingsStore } from '@/stores/settings-store';
import { toast } from '@/stores/app-store';

/**
 * Loads initial state and keeps the renderer in sync with the main process.
 * Mounted once, above the router, so every window (operator, projector, stage)
 * receives live updates.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (!isDesktopRuntime()) {
      toast.error('WorshipCastBGC must run inside the desktop application.');
      return;
    }

    void useSettingsStore.getState().load();
    void useLiveStore.getState().init();

    const unsubscribeLive = api.events.onLiveState((state) => useLiveStore.getState().apply(state));
    const unsubscribeProjector = api.events.onProjectorStatus((status) =>
      useSettingsStore.getState().applyProjector(status),
    );
    const unsubscribeNetwork = api.events.onNetworkStatus((status) =>
      useSettingsStore.getState().applyNetwork(status),
    );
    const unsubscribeDisplays = api.events.onDisplaysChanged((displays) =>
      useSettingsStore.getState().applyDisplays(displays),
    );
    const unsubscribeError = api.events.onAppError((message) => toast.error(message));

    return () => {
      unsubscribeLive();
      unsubscribeProjector();
      unsubscribeNetwork();
      unsubscribeDisplays();
      unsubscribeError();
    };
  }, []);

  return <ErrorBoundary>{children}</ErrorBoundary>;
}
