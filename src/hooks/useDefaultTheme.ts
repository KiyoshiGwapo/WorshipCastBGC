import { useEffect, useState } from 'react';
import type { ThemeSettings } from '@shared/models';
import { DEFAULT_THEME_SETTINGS } from '@shared/themes';
import { api, isDesktopRuntime } from '@/services/api';

/**
 * The theme that new content should be previewed with: the operator's chosen
 * default, falling back to the first available theme.
 */
export function useDefaultTheme(): ThemeSettings {
  const [settings, setSettings] = useState<ThemeSettings>(DEFAULT_THEME_SETTINGS);

  useEffect(() => {
    if (!isDesktopRuntime()) return;
    let cancelled = false;

    void (async () => {
      try {
        const [themes, appSettings] = await Promise.all([api.themes.list(), api.settings.get()]);
        if (cancelled) return;
        const preferred =
          themes.find((theme) => theme.id === appSettings.defaultThemeId) ??
          themes.find((theme) => theme.isDefault) ??
          themes[0];
        if (preferred) setSettings(preferred.settings);
      } catch {
        // Preview falls back to the built-in defaults; no need to interrupt the user.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return settings;
}
