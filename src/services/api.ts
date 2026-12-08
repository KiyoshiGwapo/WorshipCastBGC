import type { WorshipCastApi } from '@shared/api';

/**
 * Single access point to the Electron bridge.
 *
 * React code never touches `window.worshipcast` directly, which keeps the surface
 * small and makes it obvious where native functionality is used.
 */
function resolveApi(): WorshipCastApi {
  const bridge = typeof window !== 'undefined' ? window.worshipcast : undefined;
  if (!bridge) {
    throw new Error(
      'WorshipCastBGC native features are unavailable. Open the app with `npm run dev` or the installed desktop application.',
    );
  }
  return bridge;
}

export const api: WorshipCastApi = new Proxy({} as WorshipCastApi, {
  get(_target, property) {
    return resolveApi()[property as keyof WorshipCastApi];
  },
});

/** True when the app is running inside Electron (false in a plain browser). */
export function isDesktopRuntime(): boolean {
  return typeof window !== 'undefined' && Boolean(window.worshipcast);
}
