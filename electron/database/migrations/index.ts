import { migration001InitialSchema } from './001_initial-schema';
import { migration002SongMetadata } from './002-song-metadata';
import { migration003MediaMetadata } from './003-media-metadata';
import { migration004BibleIndexes } from './004-bible-indexes';
import { migration005SampleFlags } from './005-sample-flags';
import type { Migration } from './types';

/**
 * The ordered list of every schema change.
 *
 * To add a migration: create `00X-description.ts` exporting a Migration with the
 * next id, then append it here. Never reorder or edit existing entries.
 */
export const migrations: Migration[] = [
  migration001InitialSchema,
  migration002SongMetadata,
  migration003MediaMetadata,
  migration004BibleIndexes,
  migration005SampleFlags,
];

export const LATEST_SCHEMA_VERSION = migrations[migrations.length - 1]?.id ?? 0;
export type { Migration };
