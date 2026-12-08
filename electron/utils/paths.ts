import { app } from 'electron';
import path from 'node:path';
import {
  BACKUP_DIR_NAME,
  DATABASE_FILE_NAME,
  LOG_DIR_NAME,
  MEDIA_DIR_NAME,
} from '../../shared/constants';

/**
 * Filesystem locations used by the application.
 *
 * Everything lives inside one writable data directory so a backup can capture the
 * whole user installation, and so Windows updates never touch user content:
 *   %APPDATA%/WorshipCastBGC/
 *     worshipcast.db
 *     media/
 *     backups/
 *     logs/
 */
export function getDataDirectory(): string {
  const override = process.env.WC_DATA_DIR;
  if (override && override.trim().length > 0) return path.resolve(override);
  return app.getPath('userData');
}

export function getDatabasePath(): string {
  return path.join(getDataDirectory(), DATABASE_FILE_NAME);
}

export function getMediaDirectory(): string {
  return path.join(getDataDirectory(), MEDIA_DIR_NAME);
}

export function getBackupDirectory(): string {
  return path.join(getDataDirectory(), BACKUP_DIR_NAME);
}

export function getLogDirectory(): string {
  return path.join(getDataDirectory(), LOG_DIR_NAME);
}

export function getLogFilePath(): string {
  return path.join(getLogDirectory(), 'worshipcast.log');
}

/**
 * Absolute path to a read-only asset that ships with the application
 * (sample data, LAN pages). In development the assets live in `public/`,
 * in a packaged build Vite has copied them into `dist/`.
 */
export function bundledAssetPath(...segments: string[]): string {
  const root = app.isPackaged
    ? path.join(app.getAppPath(), 'dist')
    : path.join(app.getAppPath(), 'public');
  return path.join(root, ...segments);
}

export function isDevelopment(): boolean {
  return !app.isPackaged;
}
