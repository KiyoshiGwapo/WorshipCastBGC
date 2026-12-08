import type { SqliteDatabase } from '../connection';

/**
 * One versioned schema change.
 *
 * Rules for new migrations:
 *  - Never edit a migration that has shipped. Add a new one.
 *  - Never drop a column or table that holds user content; copy the data forward.
 *  - Wrap multi-statement changes so a failure leaves the database unchanged
 *    (the runner already runs each migration in a transaction).
 */
export interface Migration {
  /** Unique, increasing integer. Also stored in SQLite's `user_version`. */
  id: number;
  /** Short description shown in the log and in `schema_migrations`. */
  name: string;
  up(db: SqliteDatabase): void;
}
