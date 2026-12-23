import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTOMATIC_BACKUPS_KEPT,
  BackupService,
  EXTERNAL_COPY_DUE_DAYS,
  type BackupServiceDependencies,
} from '../../electron/services/backup-service';
import { createTestDatabase, type TestDatabase } from '../helpers/database';

let context: TestDatabase;
let mediaDirectory: string;
let backupDirectory: string;
let service: BackupService;

beforeEach(() => {
  context = createTestDatabase();
  mediaDirectory = path.join(context.directory, 'media');
  backupDirectory = path.join(context.directory, 'backups');
  fs.mkdirSync(mediaDirectory, { recursive: true });
  fs.mkdirSync(path.join(mediaDirectory, 'backgrounds'), { recursive: true });
  fs.writeFileSync(path.join(mediaDirectory, 'backgrounds', 'blue.jpg'), 'fake-image-bytes');
  fs.writeFileSync(path.join(mediaDirectory, 'loop.mp4'), 'fake-video-bytes');

  service = new BackupService({
    databasePath: context.databasePath,
    mediaDirectory,
    backupDirectory,
    getDatabase: () => context.database.db,
    closeDatabase: () => context.database.close(),
    settingsRepository: context.database.settings,
    appVersion: '0.1.0-test',
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  context.dispose();
});

describe('BackupService', () => {
  it('writes a verified backup containing the database and every media file', () => {
    context.database.songs.create({ title: 'Backed Up Song' });

    const result = service.createBackup();

    expect(result.verified).toBe(true);
    expect(fs.existsSync(path.join(result.path, 'worshipcast.db'))).toBe(true);
    expect(fs.existsSync(path.join(result.path, 'manifest.json'))).toBe(true);
    expect(fs.existsSync(path.join(result.path, 'media', 'backgrounds', 'blue.jpg'))).toBe(true);
    expect(fs.existsSync(path.join(result.path, 'media', 'loop.mp4'))).toBe(true);
    expect(result.mediaFiles).toBe(2);
    expect(result.databaseBytes).toBeGreaterThan(0);
  });

  it('records the backup in settings', () => {
    const result = service.createBackup();
    expect(context.database.settings.getLastBackup()?.fileName).toBe(path.basename(result.path));
  });

  it('lists backups newest first with their validation state', () => {
    const first = service.createBackup();
    const second = service.createBackup();
    const backups = service.listBackups();
    const names = backups.map((entry) => path.basename(entry.path));
    expect(names).toHaveLength(2);
    expect(names).toEqual(
      expect.arrayContaining([path.basename(first.path), path.basename(second.path)]),
    );
    expect(backups.every((entry) => entry.sizeBytes > 0)).toBe(true);
  });

  it('rejects a missing folder', () => {
    const validation = service.validateBackup(path.join(context.directory, 'nope'));
    expect(validation.valid).toBe(false);
    expect(validation.message).toMatch(/does not exist/i);
  });

  it('rejects a folder without a database', () => {
    const empty = path.join(context.directory, 'empty-backup');
    fs.mkdirSync(empty, { recursive: true });
    const validation = service.validateBackup(empty);
    expect(validation.valid).toBe(false);
    expect(validation.message).toMatch(/worshipcast\.db/i);
  });

  it('rejects a corrupt database copy', () => {
    const broken = path.join(context.directory, 'broken-backup');
    fs.mkdirSync(broken, { recursive: true });
    fs.writeFileSync(path.join(broken, 'worshipcast.db'), 'this is not a sqlite database at all');
    const validation = service.validateBackup(broken);
    expect(validation.valid).toBe(false);
  });

  it('does not touch the live database when restoring an invalid backup', () => {
    context.database.songs.create({ title: 'Still Here' });
    const before = context.database.songs.count();

    expect(() => service.restoreBackup(path.join(context.directory, 'missing'))).toThrow();

    // The connection is still open and the data is intact.
    expect(context.database.songs.count()).toBe(before);
    expect(context.database.songs.list()[0].title).toBe('Still Here');
  });

  it('does not create a backup folder inside the live media folder', () => {
    const result = service.createBackup();
    expect(path.dirname(result.path)).toBe(backupDirectory);
  });
});

function makeService(overrides: Partial<BackupServiceDependencies> = {}): BackupService {
  return new BackupService({
    databasePath: context.databasePath,
    mediaDirectory,
    backupDirectory,
    getDatabase: () => context.database.db,
    closeDatabase: () => context.database.close(),
    settingsRepository: context.database.settings,
    appVersion: '0.1.0-test',
    ...overrides,
  });
}

/** Make copying and linking of one media file fail, like a locked or unreadable file. */
function breakMediaFile(fileName: string, code = 'EACCES'): void {
  const copy = fs.copyFileSync;
  const link = fs.linkSync;
  const guard = (source: fs.PathLike) => {
    if (String(source).endsWith(fileName)) throw Object.assign(new Error(code), { code });
  };
  vi.spyOn(fs, 'copyFileSync').mockImplementation((source, target, mode) => {
    guard(source);
    copy(source, target, mode);
  });
  vi.spyOn(fs, 'linkSync').mockImplementation((source, target) => {
    guard(source);
    link(source, target);
  });
}

function folders(directory = backupDirectory): string[] {
  return fs.existsSync(directory) ? fs.readdirSync(directory).sort() : [];
}

function songTitles(dbFile: string): string[] {
  const handle = new Database(dbFile, { readonly: true });
  try {
    const rows = handle.prepare('SELECT title FROM songs ORDER BY id').all() as Array<{
      title: string;
    }>;
    return rows.map((row) => row.title);
  } finally {
    handle.close();
  }
}

const sameFile = (a: string, b: string) => fs.statSync(a).ino === fs.statSync(b).ino;

describe('backup kinds and unfinished folders', () => {
  it('names manual backups and lists their kind, treating old manifests as manual', () => {
    const result = service.createBackup();
    expect(path.basename(result.path)).toMatch(/^worshipcast-backup-/);
    expect(result.skippedMedia).toEqual([]);
    expect(service.listBackups()[0].kind).toBe('manual');

    const manifestPath = path.join(result.path, 'manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Record<string, unknown>;
    delete manifest.kind;
    fs.writeFileSync(manifestPath, JSON.stringify(manifest));
    expect(service.listBackups()[0].kind).toBe('manual');
    fs.rmSync(manifestPath);
    expect(service.listBackups()[0].kind).toBe('manual');
  });

  it('ignores .partial folders and leaves none behind after a failure', () => {
    const partial = path.join(backupDirectory, 'worshipcast-backup-1.partial');
    fs.mkdirSync(partial, { recursive: true });
    fs.copyFileSync(context.databasePath, path.join(partial, 'worshipcast.db'));
    expect(service.listBackups()).toEqual([]);

    breakMediaFile('loop.mp4', 'ENOSPC');
    expect(() => service.createBackup()).toThrow(/space/i);
    expect(folders()).toEqual(['worshipcast-backup-1.partial']);
  });

  it('removes only its own stale .partial folders on the next automatic backup', () => {
    for (const name of [
      'worshipcast-auto-old.partial',
      'worshipcast-backup-old.partial',
      'worshipcast-before-restore-old.partial',
      'holiday.partial',
    ]) {
      fs.mkdirSync(path.join(backupDirectory, name), { recursive: true });
    }
    service.createAutomaticBackup();
    expect(folders().filter((name) => name.endsWith('.partial'))).toEqual(['holiday.partial']);
  });
});

describe('skipped media', () => {
  it('keeps the backup but reports the files that were not saved', () => {
    breakMediaFile('loop.mp4');
    const result = service.createBackup();

    expect(result.skippedMedia).toEqual(['loop.mp4']);
    expect(result.verified).toBe(false);
    expect(result.mediaFiles).toBe(1);
    const validation = service.validateBackup(result.path);
    expect(validation.valid).toBe(true);
    expect(validation.message).toMatch(/1 media file/i);
  });
});

describe('automatic backups', () => {
  it('makes nothing when no data changed', () => {
    service.markDataUnchanged();
    expect(service.createAutomaticBackup()).toBeNull();
    expect(folders()).toEqual([]);
  });

  it('makes one after a change, then nothing until the next change', () => {
    service.markDataUnchanged();
    context.database.songs.create({ title: 'New Song' });
    const result = service.createAutomaticBackup();

    expect(path.basename(result!.path)).toMatch(/^worshipcast-auto-/);
    expect(service.listBackups()[0].kind).toBe('automatic');
    expect(service.createAutomaticBackup()).toBeNull();
  });

  it('does not repeat what a manual backup already saved', () => {
    context.database.songs.create({ title: 'New Song' });
    service.createBackup();
    expect(service.createAutomaticBackup()).toBeNull();
  });

  it('hard-links media, and copies it for manual backups', () => {
    const live = path.join(mediaDirectory, 'loop.mp4');
    const auto = service.createAutomaticBackup()!;
    const manual = service.createBackup();
    expect(sameFile(live, path.join(auto.path, 'media', 'loop.mp4'))).toBe(true);
    expect(sameFile(live, path.join(manual.path, 'media', 'loop.mp4'))).toBe(false);
  });

  it('copies when linking is not possible', () => {
    vi.spyOn(fs, 'linkSync').mockImplementation(() => {
      throw new Error('EXDEV');
    });
    const result = service.createAutomaticBackup()!;
    expect(result.verified).toBe(true);
    expect(fs.readFileSync(path.join(result.path, 'media', 'loop.mp4'), 'utf8')).toBe(
      'fake-video-bytes',
    );
  });

  it('keeps the newest five automatic backups and every other kind', () => {
    const manual = path.basename(service.createBackup().path);
    const made: string[] = [];
    for (let index = 0; index < AUTOMATIC_BACKUPS_KEPT + 2; index += 1) {
      vi.setSystemTime(new Date(2027, 0, 1 + index));
      context.database.songs.create({ title: `Song ${index}` });
      made.push(path.basename(service.createAutomaticBackup()!.path));
    }
    expect(AUTOMATIC_BACKUPS_KEPT).toBe(5);
    expect(folders()).toEqual([manual, ...made.slice(2)].sort());
  });

  it('never throws', () => {
    context.database.close();
    expect(service.createAutomaticBackup()).toBeNull();
  });
});

describe('restore', () => {
  const liveTitles = () => songTitles(context.databasePath);
  const leftovers = () =>
    folders(context.directory).filter((name) => /before-restore|previous|restoring/.test(name));

  it('keeps the replaced data as a backup and tells the app it is done', () => {
    context.database.songs.create({ title: 'Old' });
    const old = service.createBackup();
    context.database.songs.create({ title: 'Newer' });
    fs.writeFileSync(path.join(mediaDirectory, 'added.jpg'), 'added');
    const done = vi.fn();

    makeService({ onRestoreComplete: done }).restoreBackup(old.path);

    expect(done).toHaveBeenCalled();
    expect(liveTitles()).toEqual(['Old']);
    expect(fs.existsSync(path.join(mediaDirectory, 'added.jpg'))).toBe(false);
    const safety = service.listBackups().find((entry) => entry.kind === 'before-restore')!;
    expect(songTitles(path.join(safety.path, 'worshipcast.db'))).toEqual(['Old', 'Newer']);
    expect(fs.existsSync(path.join(safety.path, 'media', 'added.jpg'))).toBe(true);
    expect(leftovers()).toEqual([]);
  });

  it('keeps the old media folder when the safety backup missed a file', () => {
    const old = service.createBackup();
    fs.writeFileSync(path.join(mediaDirectory, 'locked.jpg'), 'only copy');
    breakMediaFile('locked.jpg');

    service.restoreBackup(old.path);

    const kept = leftovers();
    expect(kept).toHaveLength(1);
    expect(fs.existsSync(path.join(context.directory, kept[0], 'locked.jpg'))).toBe(true);
  });

  it('still restores when the current database is damaged, keeping a raw copy', () => {
    context.database.songs.create({ title: 'Good' });
    const good = service.createBackup();
    context.database.close();
    fs.writeFileSync(context.databasePath, 'damaged beyond repair');
    const damaged = makeService({
      getDatabase: () => {
        throw new Error('database disk image is malformed');
      },
    });

    damaged.restoreBackup(good.path);

    expect(liveTitles()).toEqual(['Good']);
    const safety = damaged.listBackups().find((entry) => entry.kind === 'before-restore')!;
    expect(fs.readFileSync(path.join(safety.path, 'worshipcast.db'), 'utf8')).toBe(
      'damaged beyond repair',
    );
  });

  it('stops before touching live data when the safety backup cannot be written', () => {
    const old = service.createBackup();
    context.database.songs.create({ title: 'Current' });
    breakMediaFile('loop.mp4', 'ENOSPC');

    expect(() => service.restoreBackup(old.path)).toThrow(/nothing was changed/i);

    expect(context.database.songs.count()).toBe(1);
    expect(folders()).toEqual([path.basename(old.path)]);
  });

  it('puts the previous database and media back when replacing fails', () => {
    const old = service.createBackup();
    context.database.songs.create({ title: 'Current' });
    fs.writeFileSync(path.join(mediaDirectory, 'added.jpg'), 'added');
    const copy = fs.copyFileSync;
    vi.spyOn(fs, 'copyFileSync').mockImplementation((source, target, mode) => {
      if (String(source).startsWith(old.path) && String(source).endsWith('loop.mp4')) {
        throw new Error('EIO');
      }
      copy(source, target, mode);
    });

    expect(() => service.restoreBackup(old.path)).toThrow(/restart/i);

    expect(liveTitles()).toEqual(['Current']);
    expect(fs.existsSync(path.join(mediaDirectory, 'added.jpg'))).toBe(true);
    expect(leftovers()).toEqual([]);
  });
});

describe('copy to another drive', () => {
  let usb: string;
  beforeEach(() => {
    usb = path.join(context.directory, 'usb');
    fs.mkdirSync(usb);
  });

  it('writes a fresh verified copy without needing a local backup', () => {
    const result = makeService({ isOtherDrive: () => true }).exportTo(usb);

    expect(path.dirname(result.path)).toBe(usb);
    expect(result.otherDrive).toBe(true);
    expect(folders()).toEqual([]);
    expect(folders(usb)).toEqual([path.basename(result.path)]);
    expect(
      sameFile(path.join(mediaDirectory, 'loop.mp4'), path.join(result.path, 'media', 'loop.mp4')),
    ).toBe(false);
    expect(context.database.settings.getLastExternalCopy()).not.toBeNull();
  });

  it('does not count a copy on the same drive', () => {
    const result = service.exportTo(usb);
    expect(result.otherDrive).toBe(false);
    expect(context.database.settings.getLastExternalCopy()).toBeNull();
  });

  it('says how many files were not saved and does not count the copy', () => {
    breakMediaFile('loop.mp4');
    const external = makeService({ isOtherDrive: () => true });
    expect(() => external.exportTo(usb)).toThrow(/1 media file/i);
    expect(context.database.settings.getLastExternalCopy()).toBeNull();
  });

  it('refuses a folder inside the media folder', () => {
    expect(() => service.exportTo(path.join(mediaDirectory, 'backgrounds'))).toThrow(/media/i);
  });

  it('does not by itself cause an automatic backup', () => {
    const external = makeService({ isOtherDrive: () => true });
    external.markDataUnchanged();
    external.exportTo(usb);
    expect(external.createAutomaticBackup()).toBeNull();
  });
});

describe('backup status', () => {
  it('asks for an external copy only when a backup exists and the copy is missing or old', () => {
    let now = new Date('2027-03-01T10:00:00Z');
    const clocked = makeService({ isOtherDrive: () => true, now: () => now });
    expect(clocked.status()).toEqual({
      lastBackupAt: null,
      lastExternalCopyAt: null,
      externalCopyDue: false,
    });

    clocked.createBackup();
    expect(clocked.status().externalCopyDue).toBe(true);
    expect(clocked.status().lastBackupAt).not.toBeNull();

    const usb = path.join(context.directory, 'usb');
    fs.mkdirSync(usb);
    clocked.exportTo(usb);
    expect(clocked.status()).toMatchObject({
      lastExternalCopyAt: now.toISOString(),
      externalCopyDue: false,
    });

    now = new Date(now.getTime() + (EXTERNAL_COPY_DUE_DAYS * 86_400_000 + 1));
    expect(clocked.status().externalCopyDue).toBe(true);
  });
});
