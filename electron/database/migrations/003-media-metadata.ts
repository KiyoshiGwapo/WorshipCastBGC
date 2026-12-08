import type { Migration } from './types';

/**
 * Media assets store enough information to show a useful library without
 * touching the filesystem, and to detect files that have gone missing.
 */
export const migration003MediaMetadata: Migration = {
  id: 3,
  name: 'media-metadata',
  up(db) {
    db.exec(`
      ALTER TABLE media_assets ADD COLUMN mime_type TEXT NOT NULL DEFAULT '';
      ALTER TABLE media_assets ADD COLUMN size_bytes INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE media_assets ADD COLUMN width INTEGER;
      ALTER TABLE media_assets ADD COLUMN height INTEGER;
      ALTER TABLE media_assets ADD COLUMN category TEXT NOT NULL DEFAULT '';
      ALTER TABLE media_assets ADD COLUMN updated_at TEXT NOT NULL DEFAULT '';
    `);
    // Backfill the new timestamp column so old rows remain consistent.
    db.exec(`UPDATE media_assets SET updated_at = created_at WHERE updated_at = ''`);
  },
};
