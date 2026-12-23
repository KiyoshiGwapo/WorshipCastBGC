import { nowIso, type SqliteDatabase } from '../connection';

/**
 * Key/value store for application settings and internal state (for example which
 * sample data has already been seeded).
 *
 * Values are JSON so the schema never needs to change when a setting is added.
 */
export class SettingsRepository {
  constructor(private readonly db: SqliteDatabase) {}

  get<T>(key: string): T | null {
    const row = this.db.prepare('SELECT value_json FROM settings WHERE key = ?').get(key) as
      { value_json: string } | undefined;
    if (!row) return null;
    try {
      return JSON.parse(row.value_json) as T;
    } catch {
      return null;
    }
  }

  set<T>(key: string, value: T): void {
    this.db
      .prepare(
        `INSERT INTO settings (key, value_json) VALUES (@key, @value)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json`,
      )
      .run({ key, value: JSON.stringify(value) });
  }

  remove(key: string): void {
    this.db.prepare('DELETE FROM settings WHERE key = ?').run(key);
  }

  all(): Record<string, unknown> {
    const rows = this.db.prepare('SELECT key, value_json FROM settings').all() as Array<{
      key: string;
      value_json: string;
    }>;
    const result: Record<string, unknown> = {};
    for (const row of rows) {
      try {
        result[row.key] = JSON.parse(row.value_json);
      } catch {
        result[row.key] = null;
      }
    }
    return result;
  }

  /** Internal bookkeeping value describing the last completed backup. */
  markBackupCompleted(fileName: string): void {
    this.set('backup.last', { fileName, completedAt: nowIso() });
  }

  getLastBackup(): { fileName: string; completedAt: string } | null {
    return this.get<{ fileName: string; completedAt: string }>('backup.last');
  }

  /** When a copy last reached a drive other than this laptop's. */
  markExternalCopyCompleted(completedAt: string): void {
    this.set('backup.lastExternalCopy', { completedAt });
  }

  getLastExternalCopy(): { completedAt: string } | null {
    return this.get<{ completedAt: string }>('backup.lastExternalCopy');
  }
}
