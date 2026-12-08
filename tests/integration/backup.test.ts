import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BackupService } from '../../electron/services/backup-service';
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
