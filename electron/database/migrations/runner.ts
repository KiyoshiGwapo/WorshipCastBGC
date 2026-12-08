import { AppError } from '../../utils/errors';
import { createLogger } from '../../utils/logger';
import type { SqliteDatabase } from '../connection';
import { migrations as defaultMigrations } from './index';
import type { Migration } from './types';

const log = createLogger('migrations');

export interface MigrationResult {
  applied: number[];
  currentVersion: number;
  fromVersion: number;
}

/**
 * Apply every pending migration, in id order, each inside its own transaction.
 *
 * - The `schema_migrations` table records what has run (readable history).
 * - SQLite's `user_version` is kept in sync for quick inspection with any SQLite tool.
 * - A failed migration rolls back completely and stops the startup sequence, so the
 *   database is never left half-updated. No user content is ever deleted.
 */
export function runMigrations(
  db: SqliteDatabase,
  migrationList: Migration[] = defaultMigrations,
): MigrationResult {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const fromVersion = Number(db.pragma('user_version', { simple: true }) ?? 0);
  const appliedRows = db.prepare('SELECT id FROM schema_migrations').all() as Array<{ id: number }>;
  const appliedIds = new Set(appliedRows.map((row) => row.id));

  const ordered = [...migrationList].sort((a, b) => a.id - b.id);
  const pending = ordered.filter((migration) => !appliedIds.has(migration.id));
  const appliedNow: number[] = [];

  for (const migration of pending) {
    const record = db.prepare(
      'INSERT INTO schema_migrations (id, name, applied_at) VALUES (?, ?, ?)',
    );
    const apply = db.transaction(() => {
      migration.up(db);
      record.run(migration.id, migration.name, new Date().toISOString());
      db.pragma(`user_version = ${migration.id}`);
    });

    try {
      apply();
      appliedNow.push(migration.id);
      log.info(`Applied migration ${migration.id} (${migration.name})`);
    } catch (error) {
      log.error(`Migration ${migration.id} (${migration.name}) failed`, error);
      throw new AppError(
        'DATABASE',
        `The database could not be updated to version ${migration.id} (${migration.name}). ` +
          'No changes were saved. Your existing data is untouched — please contact support with the log file.',
        error,
      );
    }
  }

  const currentVersion = Number(db.pragma('user_version', { simple: true }) ?? 0);
  if (pending.length === 0) {
    log.info(`Database schema is up to date (version ${currentVersion})`);
  }
  return { applied: appliedNow, currentVersion, fromVersion };
}

/** Current schema version stored in the database. */
export function getSchemaVersion(db: SqliteDatabase): number {
  return Number(db.pragma('user_version', { simple: true }) ?? 0);
}
