import type { z } from 'zod';
import type { DatabaseContext } from '../database';
import type { DisplayManager } from '../main/display-manager';
import type { WindowManager } from '../main/window-manager';
import type { NetworkServer } from '../network/server';
import type { BackupService } from '../services/backup-service';
import type { BibleService } from '../services/bible-service';
import type { ImportExportService } from '../services/import-export-service';
import type { LiveContentService } from '../services/live-content-service';
import type { LiveService } from '../services/live-service';
import type { MediaService } from '../services/media-service';
import type { PowerPointImportService } from '../services/powerpoint-import-service';
import type { SettingsService } from '../services/settings-service';
import type { SongService } from '../services/song-service';
import type { ThemeService } from '../services/theme-service';

export type IpcSchema = z.ZodType<unknown>;

export interface AppServices {
  settings: SettingsService;
  themes: ThemeService;
  songs: SongService;
  bible: BibleService;
  media: MediaService;
  importExport: ImportExportService;
  powerPoint: PowerPointImportService;
  live: LiveService;
  liveContent: LiveContentService;
  backup: BackupService;
}

export interface AppPaths {
  dataDirectory: string;
  databasePath: string;
  mediaDirectory: string;
  backupDirectory: string;
  logPath: string;
  /** Folder with the LAN stage/remote pages. */
  webRoot: string;
  /** Folder with the bundled public-domain Bible datasets. */
  bundledBibleDirectory: string;
}

/**
 * Everything the IPC handlers may touch. Handlers never reach for globals, which
 * makes them easy to follow and keeps startup order explicit in main/index.ts.
 */
export interface AppContext {
  appVersion: string;
  isPackaged: boolean;
  database: DatabaseContext;
  services: AppServices;
  displays: DisplayManager;
  windows: WindowManager;
  network: NetworkServer;
  paths: AppPaths;
}
