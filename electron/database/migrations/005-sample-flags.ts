import type { Migration } from './types';

/**
 * Sample content shipped on first launch must be distinguishable from content the
 * church created, so presentations and schedules carry the same `is_sample` flag
 * songs already had.
 */
export const migration005SampleFlags: Migration = {
  id: 5,
  name: 'sample-content-flags',
  up(db) {
    db.exec(`
      ALTER TABLE presentations ADD COLUMN is_sample INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE schedules ADD COLUMN is_sample INTEGER NOT NULL DEFAULT 0;
    `);
  },
};
