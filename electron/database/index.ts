import { createLogger } from '../utils/logger';
import { openDatabase, type SqliteDatabase } from './connection';
import { runMigrations } from './migrations/runner';
import { BibleRepository } from './repositories/bible-repository';
import { MediaRepository } from './repositories/media-repository';
import { PresentationRepository } from './repositories/presentation-repository';
import { ScheduleRepository } from './repositories/schedule-repository';
import { SettingsRepository } from './repositories/settings-repository';
import { SongRepository } from './repositories/song-repository';
import { StageAlertRepository } from './repositories/stage-alert-repository';
import { ThemeRepository } from './repositories/theme-repository';

const log = createLogger('database');

/**
 * Everything the application needs to talk to SQLite.
 * Created once during startup and shared by all services and IPC handlers.
 */
export interface DatabaseContext {
  db: SqliteDatabase;
  songs: SongRepository;
  bible: BibleRepository;
  presentations: PresentationRepository;
  schedules: ScheduleRepository;
  media: MediaRepository;
  themes: ThemeRepository;
  settings: SettingsRepository;
  stageAlerts: StageAlertRepository;
  close(): void;
}

export interface InitializeDatabaseOptions {
  filePath: string;
  /** Skip migrations (used by tests that build their own schema). */
  skipMigrations?: boolean;
}

export function initializeDatabase(options: InitializeDatabaseOptions): DatabaseContext {
  const db = openDatabase({ filePath: options.filePath });

  if (!options.skipMigrations) {
    runMigrations(db);
  }

  const context: DatabaseContext = {
    db,
    songs: new SongRepository(db),
    bible: new BibleRepository(db),
    presentations: new PresentationRepository(db),
    schedules: new ScheduleRepository(db),
    media: new MediaRepository(db),
    themes: new ThemeRepository(db),
    settings: new SettingsRepository(db),
    stageAlerts: new StageAlertRepository(db),
    close: () => {
      try {
        if (db.open) db.close();
      } catch (error) {
        log.warn('Failed to close the database cleanly', error);
      }
    },
  };

  log.info('Database context ready');
  return context;
}
