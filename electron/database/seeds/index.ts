import fs from 'node:fs';
import { createLogger } from '../../utils/logger';
import type { DatabaseContext } from '../index';
import type { BibleService } from '../../services/bible-service';
import type { SongService } from '../../services/song-service';
import type { ThemeService } from '../../services/theme-service';
import {
  buildSampleSchedule,
  nextSundayIso,
  samplePresentation,
  sampleSongs,
} from './sample-content';

const log = createLogger('seed');

const SAMPLE_FLAG = 'seed.sampleData.completedAt';
const BIBLE_FLAG = 'seed.bible.translation';

export interface SeedDependencies {
  database: DatabaseContext;
  songs: SongService;
  bible: BibleService;
  themes: ThemeService;
  /** Absolute path to the bundled KJV dataset (may not exist in a trimmed build). */
  bundledBiblePath: string;
}

export interface SeedReport {
  songsCreated: number;
  presentationCreated: boolean;
  scheduleCreated: boolean;
  bibleImported: string | null;
  bibleError: string | null;
}

/**
 * First-launch preparation.
 *
 * Everything here is idempotent and guarded by a settings flag, so restarting the
 * app never duplicates content. Failures are logged and never prevent startup: the
 * application must remain usable even if a dataset cannot be installed.
 */
export function runSeeders(deps: SeedDependencies): SeedReport {
  const report: SeedReport = {
    songsCreated: 0,
    presentationCreated: false,
    scheduleCreated: false,
    bibleImported: null,
    bibleError: null,
  };

  try {
    deps.themes.ensureBuiltInThemes();
  } catch (error) {
    log.error('Could not install built-in themes', error);
  }

  // 1. Bundled scripture (first launch only).
  const bibleDone = deps.database.settings.get<string>(BIBLE_FLAG);
  if (!bibleDone) {
    if (fs.existsSync(deps.bundledBiblePath)) {
      try {
        const result = deps.bible.importFromFile(deps.bundledBiblePath);
        report.bibleImported = result.translation;
        deps.database.settings.set(BIBLE_FLAG, result.translation);
        log.info(`Installed bundled Bible: ${result.translation} (${result.verses} verses)`);
      } catch (error) {
        report.bibleError = error instanceof Error ? error.message : String(error);
        log.error('Bundled Bible dataset could not be installed', error);
      }
    } else {
      log.warn(`No bundled Bible dataset found at ${deps.bundledBiblePath}`);
    }
  }

  // 2. Sample songs, presentation and service schedule.
  const samplesDone = deps.database.settings.get<string>(SAMPLE_FLAG);
  if (samplesDone) return report;

  if (deps.songs.list().length > 0) {
    // An existing library (for example from an older install) is never mixed with
    // demo content; just remember that seeding was considered.
    deps.database.settings.set(SAMPLE_FLAG, new Date().toISOString());
    return report;
  }

  const createdSongIds: number[] = [];
  for (const sample of sampleSongs) {
    try {
      const song = deps.database.songs.create(sample);
      // Flag it as sample content so the UI can label it.
      deps.database.db.prepare('UPDATE songs SET is_sample = 1 WHERE id = ?').run(song.id);
      createdSongIds.push(song.id);
      report.songsCreated += 1;
    } catch (error) {
      log.error(`Could not create sample song "${sample.title}"`, error);
    }
  }

  let presentationId: number | null = null;
  try {
    const presentation = deps.database.presentations.create(samplePresentation, { isSample: true });
    presentationId = presentation.id;
    report.presentationCreated = true;
  } catch (error) {
    log.error('Could not create the sample presentation', error);
  }

  try {
    const schedule = deps.database.schedules.create(
      buildSampleSchedule({
        songIds: createdSongIds,
        presentationId,
        serviceDate: nextSundayIso(),
      }),
      { isSample: true },
    );
    report.scheduleCreated = Boolean(schedule.id);
  } catch (error) {
    log.error('Could not create the sample service schedule', error);
  }

  deps.database.settings.set(SAMPLE_FLAG, new Date().toISOString());
  log.info(
    `Sample content installed: ${report.songsCreated} songs, presentation=${report.presentationCreated}, schedule=${report.scheduleCreated}`,
  );
  return report;
}
