import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import type { BackupEntry, BackupResult } from '../../shared/models';
import type { SettingsRepository } from '../database/repositories/settings-repository';
import { AppError } from '../utils/errors';
import {
  ensureDir,
  fileSize,
  listFilesRecursive,
  removeFileIfExists,
  timestampForFileName,
  writeJsonAtomic,
} from '../utils/files';
import { createLogger } from '../utils/logger';
import type { SqliteDatabase } from '../database/connection';

const log = createLogger('backup');

const MANIFEST_NAME = 'manifest.json';
const DATABASE_NAME = 'worshipcast.db';
const REQUIRED_TABLES = [
  'songs',
  'bible_verses',
  'presentations',
  'schedules',
  'media_assets',
  'themes',
];

interface BackupManifest {
  app: 'WorshipCastBGC';
  createdAt: string;
  appVersion: string;
  databaseBytes: number;
  mediaFiles: number;
  schemaVersion: number;
}

export interface BackupValidation {
  valid: boolean;
  message: string;
  databaseBytes: number;
}

export interface BackupServiceDependencies {
  /** Live database path. */
  databasePath: string;
  mediaDirectory: string;
  backupDirectory: string;
  getDatabase: () => SqliteDatabase;
  /** Closes the active connection so files can be replaced safely. */
  closeDatabase: () => void;
  settingsRepository: SettingsRepository;
  appVersion: string;
  /** Called after a successful restore (the app restarts to reopen the database). */
  onRestoreComplete?: () => void;
}

/**
 * Local backup and restore.
 *
 * A backup is a folder containing a consistent copy of the database plus the whole
 * managed media library. The active database is only ever *read*, never moved, so a
 * failed backup cannot damage the live installation.
 */
export class BackupService {
  constructor(private readonly deps: BackupServiceDependencies) {}

  createBackup(): BackupResult {
    const db = this.deps.getDatabase();
    try {
      // Fold the write-ahead log back into the main file first, so the copy is complete.
      db.pragma('wal_checkpoint(TRUNCATE)');
    } catch (error) {
      log.warn('Could not checkpoint the database before backup', error);
    }

    const folderName = `worshipcast-backup-${timestampForFileName()}`;
    const target = this.uniqueFolder(folderName);
    ensureDir(target);

    const databaseBytes = fileSize(this.deps.databasePath);
    try {
      fs.copyFileSync(this.deps.databasePath, path.join(target, DATABASE_NAME));
    } catch (error) {
      log.error('Failed to copy the database for backup', error);
      throw new AppError('BACKUP_INVALID', 'The backup could not copy the database file.');
    }

    let mediaFiles = 0;
    const mediaTarget = path.join(target, 'media');
    ensureDir(mediaTarget);
    for (const sourceFile of listFilesRecursive(this.deps.mediaDirectory)) {
      const relative = path.relative(this.deps.mediaDirectory, sourceFile);
      const destination = path.join(mediaTarget, relative);
      ensureDir(path.dirname(destination));
      try {
        fs.copyFileSync(sourceFile, destination);
        mediaFiles += 1;
      } catch (error) {
        log.warn(`Could not copy media file ${relative} into the backup`, error);
      }
    }

    const manifest: BackupManifest = {
      app: 'WorshipCastBGC',
      createdAt: new Date().toISOString(),
      appVersion: this.deps.appVersion,
      databaseBytes,
      mediaFiles,
      schemaVersion: readSchemaVersion(path.join(target, DATABASE_NAME)),
    };
    writeJsonAtomic(path.join(target, MANIFEST_NAME), manifest);

    const validation = this.validateBackup(target);
    if (!validation.valid) {
      throw new AppError(
        'BACKUP_INVALID',
        `The backup was written but failed verification: ${validation.message}`,
      );
    }

    this.deps.settingsRepository.markBackupCompleted(path.basename(target));
    log.info(`Backup created at ${target} (${mediaFiles} media files)`);
    return { path: target, databaseBytes, mediaFiles, verified: validation.valid };
  }

  listBackups(): BackupEntry[] {
    ensureDir(this.deps.backupDirectory);
    const entries: BackupEntry[] = [];
    for (const name of fs.readdirSync(this.deps.backupDirectory)) {
      const fullPath = path.join(this.deps.backupDirectory, name);
      if (!fs.statSync(fullPath).isDirectory()) continue;
      const dbFile = path.join(fullPath, DATABASE_NAME);
      if (!fs.existsSync(dbFile)) continue;
      let createdAt = fs.statSync(fullPath).mtime.toISOString();
      const manifest = readManifest(fullPath);
      if (manifest) createdAt = manifest.createdAt;
      entries.push({
        fileName: name,
        path: fullPath,
        sizeBytes: directorySize(fullPath),
        createdAt,
      });
    }
    return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  /** Integrity-check a backup folder without touching the live data. */
  validateBackup(backupPath: string): BackupValidation {
    const dbFile = path.join(backupPath, DATABASE_NAME);
    if (!fs.existsSync(backupPath) || !fs.statSync(backupPath).isDirectory()) {
      return { valid: false, message: 'That backup folder does not exist.', databaseBytes: 0 };
    }
    if (!fs.existsSync(dbFile)) {
      return {
        valid: false,
        message: 'The backup folder does not contain worshipcast.db.',
        databaseBytes: 0,
      };
    }

    let handle: Database.Database | null = null;
    try {
      handle = new Database(dbFile, { readonly: true, fileMustExist: true });
      const integrity = handle.pragma('integrity_check', { simple: true }) as string;
      if (integrity !== 'ok') {
        return {
          valid: false,
          message: `SQLite reported: ${integrity}`,
          databaseBytes: fileSize(dbFile),
        };
      }
      const tableRows = handle
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
        .all() as Array<{ name: string }>;
      const tables = new Set(tableRows.map((row) => row.name));
      const missing = REQUIRED_TABLES.filter((table) => !tables.has(table));
      if (missing.length > 0) {
        return {
          valid: false,
          message: `The backup is missing required tables: ${missing.join(', ')}.`,
          databaseBytes: fileSize(dbFile),
        };
      }
      return { valid: true, message: 'Backup verified.', databaseBytes: fileSize(dbFile) };
    } catch (error) {
      log.error('Backup validation failed', error);
      return {
        valid: false,
        message: 'The backup database could not be opened. It may be damaged.',
        databaseBytes: fileSize(dbFile),
      };
    } finally {
      try {
        handle?.close();
      } catch {
        // ignore
      }
    }
  }

  /**
   * Replace the live database and media library with a backup.
   *
   * The current database is closed first, the previous media folder is kept under a
   * `media-before-restore-*` name, and the app is restarted afterwards so every
   * service reopens the restored files.
   */
  restoreBackup(backupPath: string): void {
    const validation = this.validateBackup(backupPath);
    if (!validation.valid) {
      throw new AppError('BACKUP_INVALID', `This backup cannot be restored. ${validation.message}`);
    }

    try {
      this.deps.getDatabase().pragma('wal_checkpoint(TRUNCATE)');
    } catch {
      // A checkpoint failure is not fatal; the database is closed right afterwards.
    }
    this.deps.closeDatabase();

    const stamp = timestampForFileName();
    try {
      removeFileIfExists(`${this.deps.databasePath}-wal`);
      removeFileIfExists(`${this.deps.databasePath}-shm`);
      fs.copyFileSync(path.join(backupPath, DATABASE_NAME), this.deps.databasePath);

      const backupMedia = path.join(backupPath, 'media');
      if (fs.existsSync(backupMedia)) {
        if (fs.existsSync(this.deps.mediaDirectory)) {
          fs.renameSync(
            this.deps.mediaDirectory,
            `${this.deps.mediaDirectory}-before-restore-${stamp}`,
          );
        }
        ensureDir(this.deps.mediaDirectory);
        copyDirectory(backupMedia, this.deps.mediaDirectory);
      }
    } catch (error) {
      log.error('Restore failed while copying files', error);
      throw new AppError(
        'BACKUP_INVALID',
        'The restore could not be completed. Your previous media folder was preserved. ' +
          'Restart WorshipCastBGC and try again with a different backup.',
        error,
      );
    }

    log.info(`Restored backup ${backupPath}; restarting the application`);
    this.deps.onRestoreComplete?.();
  }

  /** Copy one backup folder to a location the operator chooses (USB stick etc.). */
  exportBackupTo(backupPath: string, targetDirectory: string): string {
    if (!fs.existsSync(backupPath)) {
      throw new AppError('NOT_FOUND', 'That backup no longer exists.');
    }
    const target = path.join(targetDirectory, path.basename(backupPath));
    copyDirectory(backupPath, target);
    log.info(`Exported backup to ${target}`);
    return target;
  }

  private uniqueFolder(baseName: string): string {
    ensureDir(this.deps.backupDirectory);
    let candidate = path.join(this.deps.backupDirectory, baseName);
    let counter = 1;
    while (fs.existsSync(candidate)) {
      candidate = path.join(this.deps.backupDirectory, `${baseName}-${counter}`);
      counter += 1;
    }
    return candidate;
  }
}

function readSchemaVersion(dbFile: string): number {
  let handle: Database.Database | null = null;
  try {
    handle = new Database(dbFile, { readonly: true, fileMustExist: true });
    return Number(handle.pragma('user_version', { simple: true }) ?? 0);
  } catch {
    return 0;
  } finally {
    try {
      handle?.close();
    } catch {
      // ignore
    }
  }
}

function readManifest(folder: string): BackupManifest | null {
  const manifestPath = path.join(folder, MANIFEST_NAME);
  if (!fs.existsSync(manifestPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as BackupManifest;
  } catch {
    return null;
  }
}

function copyDirectory(source: string, destination: string): void {
  ensureDir(destination);
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const sourcePath = path.join(source, entry.name);
    const destinationPath = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      copyDirectory(sourcePath, destinationPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(sourcePath, destinationPath);
    }
  }
}

function directorySize(folder: string): number {
  return listFilesRecursive(folder).reduce((total, file) => total + fileSize(file), 0);
}
