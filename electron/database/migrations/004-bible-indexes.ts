import { CANONICAL_BOOKS } from '../canonical-books';
import type { Migration } from './types';

/**
 * Bible storage gained translation metadata plus the columns needed for fast
 * lookups and canonical ordering (position 1-66 and testament).
 *
 * Only additive changes: existing verse rows are kept and the new columns are
 * backfilled from the canonical book list before the unique index is created.
 */
export const migration004BibleIndexes: Migration = {
  id: 4,
  name: 'bible-indexes-and-metadata',
  up(db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS bible_translations (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        license TEXT NOT NULL DEFAULT '',
        verse_count INTEGER NOT NULL DEFAULT 0,
        imported_at TEXT NOT NULL
      );

      ALTER TABLE bible_verses ADD COLUMN book_position INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE bible_verses ADD COLUMN testament TEXT NOT NULL DEFAULT 'OT';
    `);

    // Backfill positions for verses that already exist in older databases.
    const updatePosition = db.prepare(
      `UPDATE bible_verses SET book_position = ?, testament = ? WHERE book = ?`,
    );
    for (const entry of CANONICAL_BOOKS) {
      updatePosition.run(entry.position, entry.position <= 39 ? 'OT' : 'NT', entry.book);
    }

    db.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_bible_unique_verse
        ON bible_verses (translation, book, chapter, verse);
      CREATE INDEX IF NOT EXISTS idx_bible_lookup
        ON bible_verses (translation, book_position, chapter, verse);
      CREATE INDEX IF NOT EXISTS idx_bible_text
        ON bible_verses (translation, text);
      CREATE INDEX IF NOT EXISTS idx_bible_testament
        ON bible_verses (translation, testament);

      CREATE INDEX IF NOT EXISTS idx_songs_title ON songs (title COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS idx_songs_category ON songs (category COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS idx_songs_updated ON songs (updated_at DESC);

      CREATE INDEX IF NOT EXISTS idx_presentations_title ON presentations (title COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS idx_schedules_date ON schedules (service_date DESC);
      CREATE INDEX IF NOT EXISTS idx_media_type ON media_assets (type);
      CREATE INDEX IF NOT EXISTS idx_media_category ON media_assets (category COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS idx_themes_default ON themes (is_default);
    `);
  },
};
