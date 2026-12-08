import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { AppError } from '../utils/errors';
import { createLogger } from '../utils/logger';

const log = createLogger('database');

export type SqliteDatabase = Database.Database;

export interface OpenDatabaseOptions {
  /** Absolute path to the SQLite file, or ':memory:' for tests. */
  filePath: string;
  readonly?: boolean;
}

/**
 * Open (and if necessary create) the application database.
 *
 * PRAGMAs are applied here rather than in migrations because they describe how the
 * connection behaves, not what the schema contains.
 */
export function openDatabase(options: OpenDatabaseOptions): SqliteDatabase {
  const { filePath, readonly = false } = options;
  try {
    if (filePath !== ':memory:') {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
    }
    const db = new Database(filePath, { readonly });
    if (filePath !== ':memory:') {
      db.pragma('journal_mode = WAL');
    }
    db.pragma('foreign_keys = ON');
    db.pragma('synchronous = NORMAL');
    db.pragma('busy_timeout = 5000');
    log.info(`Database opened at ${filePath}${readonly ? ' (read-only)' : ''}`);
    return db;
  } catch (error) {
    log.error('Failed to open the database', error);
    throw new AppError(
      'DATABASE',
      'The local database could not be opened. Check that the application data folder is writable.',
      error,
    );
  }
}

export function closeDatabase(db: SqliteDatabase | null): void {
  if (!db) return;
  try {
    if (db.open) db.close();
    log.info('Database closed');
  } catch (error) {
    log.warn('Error while closing the database', error);
  }
}

/** Run a function inside a transaction, returning its result. */
export function inTransaction<T>(db: SqliteDatabase, work: () => T): T {
  return db.transaction(work)();
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** Escape a user search term for use with `LIKE ... ESCAPE '\'`. */
export function likePattern(term: string): string {
  const escaped = term.replace(/[\\%_]/g, (match) => `\\${match}`);
  return `%${escaped}%`;
}
