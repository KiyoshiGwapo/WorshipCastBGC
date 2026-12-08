import { useEffect, useState } from 'react';
import type { BibleTranslation, MediaAsset, Presentation, Schedule, Song } from '@shared/models';
import { api, isDesktopRuntime } from '@/services/api';

export interface DashboardStats {
  songs: Song[];
  presentations: Presentation[];
  schedules: Schedule[];
  media: MediaAsset[];
  translations: BibleTranslation[];
  loading: boolean;
}

const EMPTY: DashboardStats = {
  songs: [],
  presentations: [],
  schedules: [],
  media: [],
  translations: [],
  loading: true,
};

/** Loads the small data sets the dashboard summarises. */
export function useDashboardStats(): DashboardStats {
  const [stats, setStats] = useState<DashboardStats>(EMPTY);

  useEffect(() => {
    if (!isDesktopRuntime()) {
      setStats({ ...EMPTY, loading: false });
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const [songs, presentations, schedules, media, translations] = await Promise.all([
          api.songs.list(),
          api.presentations.list(),
          api.schedules.list(),
          api.media.list(),
          api.bible.translations(),
        ]);
        if (cancelled) return;
        setStats({ songs, presentations, schedules, media, translations, loading: false });
      } catch {
        if (!cancelled) setStats({ ...EMPTY, loading: false });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return stats;
}
