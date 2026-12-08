import fs from 'node:fs';
import path from 'node:path';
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

export interface SeedDependencies {
  database: DatabaseContext;
  songs: SongService;
  bible: BibleService;
  themes: ThemeService;
  /** Folder with the bundled public-domain Bible datasets (may be missing in a trimmed build). */
  bundledBibleDirectory: string;
}

export interface SeedReport {
  songsCreated: number;
  presentationCreated: boolean;
  scheduleCreated: boolean;
  bibleImported: string[];
  bibleErrors: string[];
}

/** Dataset files shipped with the app, for example `kjv.json` or `rvr.json`. */
function bundledBibleFiles(directory: string): string[] {
  if (!fs.existsSync(directory)) return [];
  return fs
    .readdirSync(directory)
    .filter((name) => name.toLowerCase().endsWith('.json'))
    .sort()
    .map((name) => path.join(directory, name));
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
    bibleImported: [],
    bibleErrors: [],
  };

  try {
    deps.themes.ensureBuiltInThemes();
  } catch (error) {
    log.error('Could not install built-in themes', error);
  }

  // 1. Bundled scripture. Every dataset that is not in the database yet is imported, so
  //    a new translation added to a release reaches existing installations too.
  const files = bundledBibleFiles(deps.bundledBibleDirectory);
  if (files.length === 0) {
    log.warn(`No bundled Bible datasets found in ${deps.bundledBibleDirectory}`);
  } else {
    try {
      // A translation with no verses is left over from an earlier failed import, so it
      // is imported again instead of being skipped.
      const installed = new Set(
        deps.bible
          .translations()
          .filter((entry) => entry.verseCount > 0)
          .map((entry) => entry.id),
      );
      for (const file of files) {
        const code = path.basename(file, path.extname(file)).toUpperCase();
        if (installed.has(code)) continue;
        try {
          const result = deps.bible.importFromFile(file);
          installed.add(result.translation);
          report.bibleImported.push(result.translation);
          log.info(`Installed bundled Bible: ${result.translation} (${result.verses} verses)`);
        } catch (error) {
          report.bibleErrors.push(error instanceof Error ? error.message : String(error));
          log.error(`Bundled Bible dataset ${path.basename(file)} could not be installed`, error);
        }
      }
    } catch (error) {
      report.bibleErrors.push(error instanceof Error ? error.message : String(error));
      log.error('Bundled Bible datasets could not be listed', error);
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
