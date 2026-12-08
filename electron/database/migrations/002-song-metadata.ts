import type { Migration } from './types';

/**
 * Songs gained church-specific metadata after the first release:
 * category, notes, musical key/tempo, a theme preference and a sample flag.
 *
 * Only additive changes, so existing songs keep all of their content.
 */
export const migration002SongMetadata: Migration = {
  id: 2,
  name: 'song-metadata',
  up(db) {
    db.exec(`
      ALTER TABLE songs ADD COLUMN category TEXT NOT NULL DEFAULT '';
      ALTER TABLE songs ADD COLUMN notes TEXT NOT NULL DEFAULT '';
      ALTER TABLE songs ADD COLUMN song_key TEXT NOT NULL DEFAULT '';
      ALTER TABLE songs ADD COLUMN tempo TEXT NOT NULL DEFAULT '';
      ALTER TABLE songs ADD COLUMN theme_id INTEGER REFERENCES themes(id) ON DELETE SET NULL;
      ALTER TABLE songs ADD COLUMN is_sample INTEGER NOT NULL DEFAULT 0;
    `);
  },
};
