import type { StageAlert } from '../../../shared/models';
import { nowIso, type SqliteDatabase } from '../connection';

interface StageAlertRow {
  id: number;
  message: string;
  created_at: string;
  expires_at: string | null;
}

/**
 * Stage alerts are short messages typed by the operator ("Choir to the platform",
 * "5 minutes until service") that appear on the confidence monitor.
 */
export class StageAlertRepository {
  constructor(private readonly db: SqliteDatabase) {}

  /** Replace the current alert with a new one. */
  setActive(message: string, durationMs: number | null = null): StageAlert {
    const createdAt = nowIso();
    const expiresAt = durationMs ? new Date(Date.now() + durationMs).toISOString() : null;
    return this.db.transaction(() => {
      this.db.prepare('DELETE FROM stage_alerts').run();
      const info = this.db
        .prepare('INSERT INTO stage_alerts (message, created_at, expires_at) VALUES (?, ?, ?)')
        .run(message, createdAt, expiresAt);
      return {
        id: Number(info.lastInsertRowid),
        message,
        createdAt,
        expiresAt,
      };
    })();
  }

  getActive(): StageAlert | null {
    const row = this.db
      .prepare(
        `SELECT id, message, created_at, expires_at FROM stage_alerts
         WHERE expires_at IS NULL OR expires_at > ?
         ORDER BY id DESC LIMIT 1`,
      )
      .get(nowIso()) as StageAlertRow | undefined;
    return row ? rowToAlert(row) : null;
  }

  clear(): void {
    this.db.prepare('DELETE FROM stage_alerts').run();
  }

  clearExpired(): void {
    this.db
      .prepare('DELETE FROM stage_alerts WHERE expires_at IS NOT NULL AND expires_at <= ?')
      .run(nowIso());
  }
}

function rowToAlert(row: StageAlertRow): StageAlert {
  return {
    id: row.id,
    message: row.message,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}
