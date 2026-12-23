import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import type {
  BackupEntry,
  BackupExportResult,
  BackupKind,
  BackupResult,
  BackupStatus,
} from '../../shared/models';
import type { SettingsRepository } from '../database/repositories/settings-repository';
import { AppError } from '../utils/errors';
import {
  ensureDir,
  fileSize,
  isOtherDrive,
  isPathInside,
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
const PARTIAL_SUFFIX = '.partial';
const VERIFIED_MESSAGE = 'Backup verified.';
const FOLDER_PREFIX: Record<BackupKind, string> = {
  manual: 'worshipcast-backup-',
  automatic: 'worshipcast-auto-',
  'before-restore': 'worshipcast-before-restore-',
};
export const AUTOMATIC_BACKUPS_KEPT = 5;
export const EXTERNAL_COPY_DUE_DAYS = 7;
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
  /** Missing in backups made before kinds existed. */
  kind?: BackupKind;
  skippedMedia?: string[];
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
  now?: () => Date;
  isOtherDrive?: (dataDirectory: string, targetDirectory: string) => boolean;
}

/**
 * Local backup and restore.
 *
 * A backup is a folder containing a consistent copy of the database plus the whole
 * managed media library. The active database is only ever *read*, never moved, so a
 * failed backup cannot damage the live installation.
 */
export class BackupService {
  /** `total_changes()` when the data was last saved; null means treat it as changed. */
  private savedChanges: number | null = null;

  constructor(private readonly deps: BackupServiceDependencies) {}

  createBackup(): BackupResult {
    this.checkpoint();
    const result = this.writeBackup('manual', this.deps.backupDirectory);
    this.recordLocalBackup(result);
    return result;
  }

  /**
   * The backup made while the app closes. Returns null when nothing changed or when it
   * could not be made, because closing must never fail.
   */
  createAutomaticBackup(): BackupResult | null {
    try {
      if (!this.hasDataChanged()) return null;
      this.removeStalePartials();
      this.checkpoint();
      const result = this.writeBackup('automatic', this.deps.backupDirectory);
      this.recordLocalBackup(result);
      this.removeOldAutomaticBackups(result.path);
      return result;
    } catch (error) {
      log.error('The automatic backup could not be made', error);
      return null;
    }
  }

  /** Remember the current data as already saved (start-up seeding is not a change). */
  markDataUnchanged(): void {
    this.savedChanges = this.totalChanges();
  }

  /** Write a fresh backup straight to a folder the operator picked (USB drive etc.). */
  exportTo(targetDirectory: string): BackupExportResult {
    if (isPathInside(this.deps.mediaDirectory, targetDirectory)) {
      throw new AppError(
        'BACKUP_INVALID',
        'Choose a folder that is not inside the media folder of the app.',
      );
    }
    this.checkpoint();
    const result = this.writeBackup('manual', targetDirectory);
    if (result.skippedMedia.length > 0) {
      throw new AppError(
        'BACKUP_INVALID',
        `${result.skippedMedia.length} media file(s) could not be saved. ` +
          `The copy at ${result.path} has everything else. Close other programs and try again.`,
      );
    }

    const otherDrive = (this.deps.isOtherDrive ?? isOtherDrive)(
      path.dirname(this.deps.databasePath),
      targetDirectory,
    );
    if (otherDrive) {
      // Noting the copy is not a change that needs another backup.
      const wasSaved = !this.hasDataChanged();
      this.deps.settingsRepository.markExternalCopyCompleted(this.now().toISOString());
      if (wasSaved) this.markDataUnchanged();
    }
    return { path: result.path, otherDrive };
  }

  status(): BackupStatus {
    const newest = this.scanBackups()[0];
    const lastExternalCopyAt =
      this.deps.settingsRepository.getLastExternalCopy()?.completedAt ?? null;
    const age = lastExternalCopyAt
      ? this.now().getTime() - Date.parse(lastExternalCopyAt)
      : Number.POSITIVE_INFINITY;
    return {
      lastBackupAt: newest?.createdAt ?? null,
      lastExternalCopyAt,
      externalCopyDue: Boolean(newest) && age > EXTERNAL_COPY_DUE_DAYS * 86_400_000,
    };
  }

  listBackups(): BackupEntry[] {
    return this.scanBackups().map((entry) => ({ ...entry, sizeBytes: directorySize(entry.path) }));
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
      const missingMedia = countMissingMedia(backupPath);
      return {
        valid: true,
        message:
          missingMedia > 0
            ? `The database is good, but ${missingMedia} media file(s) are missing from this backup.`
            : VERIFIED_MESSAGE,
        databaseBytes: fileSize(dbFile),
      };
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
   * The current data is first saved as a `before-restore` backup, and put back if the
   * files cannot be replaced. The app is restarted afterwards so every service reopens
   * the restored files.
   */
  restoreBackup(backupPath: string): void {
    const validation = this.validateBackup(backupPath);
    if (!validation.valid) {
      throw new AppError('BACKUP_INVALID', `This backup cannot be restored. ${validation.message}`);
    }

    // Both happen while the live database is still open and untouched.
    this.checkpoint();
    let safety: BackupResult;
    try {
      safety = this.writeBackup('before-restore', this.deps.backupDirectory);
    } catch (error) {
      log.error('Could not save the current data before restoring', error);
      const reason = error instanceof AppError ? ` ${error.message}` : '';
      throw new AppError(
        'BACKUP_INVALID',
        `The current data could not be saved first, so nothing was changed.${reason}`,
        error,
      );
    }
    this.deps.closeDatabase();

    const oldMedia = this.replaceLiveFiles(backupPath);

    // The safety backup holds the same files, unless some could not be saved.
    if (oldMedia && safety.skippedMedia.length === 0) {
      try {
        fs.rmSync(oldMedia, { recursive: true, force: true });
      } catch (error) {
        log.warn(`Could not remove ${oldMedia}`, error);
      }
    }

    log.info(`Restored backup ${backupPath}; restarting the application`);
    this.deps.onRestoreComplete?.();
  }

  /** Returns where the previous media folder was moved to, or null when it was not. */
  private replaceLiveFiles(backupPath: string): string | null {
    const { databasePath, mediaDirectory } = this.deps;
    const incoming = `${databasePath}.restoring`;
    const previous = `${databasePath}.previous`;
    const oldMedia = `${mediaDirectory}-before-restore-${timestampForFileName()}`;
    const moved: string[] = [];
    let mediaMoved = false;

    try {
      fs.copyFileSync(path.join(backupPath, DATABASE_NAME), incoming);
      for (const suffix of ['', '-wal', '-shm']) {
        removeFileIfExists(previous + suffix);
        if (!fs.existsSync(databasePath + suffix)) continue;
        fs.renameSync(databasePath + suffix, previous + suffix);
        moved.push(suffix);
      }
      fs.renameSync(incoming, databasePath);

      const backupMedia = path.join(backupPath, 'media');
      if (fs.existsSync(backupMedia)) {
        if (fs.existsSync(mediaDirectory)) {
          fs.renameSync(mediaDirectory, oldMedia);
          mediaMoved = true;
        }
        copyDirectory(backupMedia, mediaDirectory);
      }
    } catch (error) {
      log.error('Restore failed while replacing files', error);
      let outcome = 'Your previous database and media were put back.';
      try {
        if (mediaMoved) {
          fs.rmSync(mediaDirectory, { recursive: true, force: true });
          fs.renameSync(oldMedia, mediaDirectory);
        }
        for (const suffix of moved) {
          fs.rmSync(databasePath + suffix, { force: true });
          fs.renameSync(previous + suffix, databasePath + suffix);
        }
        removeFileIfExists(incoming);
      } catch (rollbackError) {
        log.error('Could not put the previous files back', rollbackError);
        outcome = 'Your previous data is kept in the newest "Before a restore" backup.';
      }
      throw new AppError(
        'BACKUP_INVALID',
        `The restore could not be completed. ${outcome} ` +
          'Restart WorshipCastBGC and try again with a different backup.',
        error,
      );
    }

    for (const suffix of moved) removeFileIfExists(previous + suffix);
    return mediaMoved ? oldMedia : null;
  }

  private now(): Date {
    return this.deps.now?.() ?? new Date();
  }

  private totalChanges(): number {
    const row = this.deps.getDatabase().prepare('SELECT total_changes() AS total').get() as {
      total: number;
    };
    return row.total;
  }

  private hasDataChanged(): boolean {
    return this.savedChanges === null || this.totalChanges() !== this.savedChanges;
  }

  /** Fold the write-ahead log back into the main file, so a copy of it is complete. */
  private checkpoint(): void {
    try {
      this.deps.getDatabase().pragma('wal_checkpoint(TRUNCATE)');
    } catch (error) {
      log.warn('Could not checkpoint the database before backup', error);
    }
  }

  private recordLocalBackup(result: BackupResult): void {
    this.deps.settingsRepository.markBackupCompleted(path.basename(result.path));
    // An incomplete backup leaves the data marked as changed, so closing tries again.
    if (result.verified) this.markDataUnchanged();
  }

  /**
   * Build a backup in a `.partial` folder and give it its real name only once it is
   * complete, so a shutdown halfway never leaves something that looks like a backup.
   */
  private writeBackup(kind: BackupKind, parentDirectory: string): BackupResult {
    let partial: string | null = null;
    try {
      ensureDir(parentDirectory);
      const target = uniqueFolder(
        parentDirectory,
        `${FOLDER_PREFIX[kind]}${timestampForFileName(this.now())}`,
      );
      partial = target + PARTIAL_SUFFIX;
      ensureDir(partial);

      const databaseCopy = path.join(partial, DATABASE_NAME);
      fs.copyFileSync(this.deps.databasePath, databaseCopy);
      const databaseBytes = fileSize(databaseCopy);

      const { mediaFiles, skippedMedia } = this.copyMedia(
        path.join(partial, 'media'),
        kind !== 'manual',
      );

      const manifest: BackupManifest = {
        app: 'WorshipCastBGC',
        kind,
        createdAt: this.now().toISOString(),
        appVersion: this.deps.appVersion,
        databaseBytes,
        mediaFiles,
        skippedMedia,
        schemaVersion: readSchemaVersion(databaseCopy),
      };
      writeJsonAtomic(path.join(partial, MANIFEST_NAME), manifest);

      const validation = this.validateBackup(partial);
      if (!validation.valid) {
        // A damaged database is often why someone restores, so keep it as it is.
        if (kind !== 'before-restore') {
          throw new AppError(
            'BACKUP_INVALID',
            `The backup was written but failed verification: ${validation.message}`,
          );
        }
        const writeAheadLog = `${this.deps.databasePath}-wal`;
        if (fileSize(writeAheadLog) > 0) fs.copyFileSync(writeAheadLog, `${databaseCopy}-wal`);
      }

      fs.renameSync(partial, target);
      log.info(`Backup created at ${target} (${mediaFiles} media files)`);
      return {
        path: target,
        databaseBytes,
        mediaFiles,
        skippedMedia,
        verified: validation.valid && skippedMedia.length === 0,
      };
    } catch (error) {
      log.error('Backup failed', error);
      if (partial) fs.rmSync(partial, { recursive: true, force: true });
      if (error instanceof AppError) throw error;
      throw new AppError(
        'BACKUP_INVALID',
        isDiskFull(error)
          ? 'There is not enough free space for the backup. Free some space and try again.'
          : 'The backup could not be written. Check the drive and try again.',
        error,
      );
    }
  }

  /**
   * `link` hard-links instead of copying, so closing stays fast with gigabytes of media.
   * That is safe because managed media files are never changed in place.
   */
  private copyMedia(target: string, link: boolean) {
    ensureDir(target);
    let mediaFiles = 0;
    const skippedMedia: string[] = [];
    for (const source of listFilesRecursive(this.deps.mediaDirectory)) {
      const relative = path.relative(this.deps.mediaDirectory, source);
      const destination = path.join(target, relative);
      ensureDir(path.dirname(destination));
      try {
        if (!link || !tryLink(source, destination)) fs.copyFileSync(source, destination);
        mediaFiles += 1;
      } catch (error) {
        // A full drive is a failed backup, not one unreadable file.
        if (isDiskFull(error)) throw error;
        log.warn(`Could not copy media file ${relative} into the backup`, error);
        removeFileIfExists(destination);
        skippedMedia.push(relative);
      }
    }
    return { mediaFiles, skippedMedia };
  }

  /** Every finished backup in the backup folder, newest first. */
  private scanBackups(): Array<Omit<BackupEntry, 'sizeBytes'>> {
    ensureDir(this.deps.backupDirectory);
    const entries: Array<Omit<BackupEntry, 'sizeBytes'>> = [];
    for (const name of fs.readdirSync(this.deps.backupDirectory)) {
      if (name.endsWith(PARTIAL_SUFFIX)) continue;
      const fullPath = path.join(this.deps.backupDirectory, name);
      if (!fs.statSync(fullPath).isDirectory()) continue;
      if (!fs.existsSync(path.join(fullPath, DATABASE_NAME))) continue;
      const manifest = readManifest(fullPath);
      entries.push({
        kind: manifest?.kind ?? 'manual',
        fileName: name,
        path: fullPath,
        createdAt: manifest?.createdAt ?? fs.statSync(fullPath).mtime.toISOString(),
      });
    }
    return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  private removeStalePartials(): void {
    ensureDir(this.deps.backupDirectory);
    for (const entry of fs.readdirSync(this.deps.backupDirectory, { withFileTypes: true })) {
      const ours = Object.values(FOLDER_PREFIX).some((prefix) => entry.name.startsWith(prefix));
      if (!ours || !entry.isDirectory() || !entry.name.endsWith(PARTIAL_SUFFIX)) continue;
      try {
        fs.rmSync(path.join(this.deps.backupDirectory, entry.name), {
          recursive: true,
          force: true,
        });
      } catch (error) {
        log.warn(`Could not remove the unfinished backup ${entry.name}`, error);
      }
    }
  }

  /** Keep the newest automatic backups. Other kinds are never removed. */
  private removeOldAutomaticBackups(justMade: string): void {
    const older = this.scanBackups().filter(
      (entry) =>
        entry.path !== justMade &&
        entry.kind === 'automatic' &&
        entry.fileName.startsWith(FOLDER_PREFIX.automatic) &&
        !fs.lstatSync(entry.path).isSymbolicLink(),
    );
    for (const entry of older.slice(AUTOMATIC_BACKUPS_KEPT - 1)) {
      try {
        fs.rmSync(entry.path, { recursive: true, force: true });
      } catch (error) {
        log.warn(`Could not remove the old backup ${entry.fileName}`, error);
      }
    }
  }
}

function uniqueFolder(parent: string, baseName: string): string {
  let candidate = path.join(parent, baseName);
  let counter = 1;
  while (fs.existsSync(candidate) || fs.existsSync(candidate + PARTIAL_SUFFIX)) {
    candidate = path.join(parent, `${baseName}-${counter}`);
    counter += 1;
  }
  return candidate;
}

function tryLink(source: string, destination: string): boolean {
  try {
    fs.linkSync(source, destination);
    return true;
  } catch {
    return false;
  }
}

function isDiskFull(error: unknown): boolean {
  return (error as NodeJS.ErrnoException | null)?.code === 'ENOSPC';
}

function countMissingMedia(folder: string): number {
  const manifest = readManifest(folder);
  if (!manifest) return 0;
  const present = listFilesRecursive(path.join(folder, 'media')).length;
  return (manifest.skippedMedia?.length ?? 0) + Math.max(0, manifest.mediaFiles - present);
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
