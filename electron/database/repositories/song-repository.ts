import type { Song, SongInput, SongQuery, SongSection } from '../../../shared/models';
import { createSectionId, normalizeSections } from '../../../shared/song';
import { AppError } from '../../utils/errors';
import { likePattern, nowIso, type SqliteDatabase } from '../connection';

interface SongRow {
  id: number;
  title: string;
  author: string;
  copyright: string;
  ccli_number: string | null;
  slides_json: string;
  default_background: string | null;
  category: string;
  notes: string;
  song_key: string;
  tempo: string;
  theme_id: number | null;
  is_sample: number;
  created_at: string;
  updated_at: string;
}

const SELECT_COLUMNS = `
  id, title, author, copyright, ccli_number, slides_json, default_background,
  category, notes, song_key, tempo, theme_id, is_sample, created_at, updated_at
`;

/**
 * Persistence for songs. Lyrics live in `slides_json` as an ordered array of
 * sections; everything else is a plain column.
 *
 * This class does no business logic beyond storing/loading: services own validation
 * and slide generation.
 */
export class SongRepository {
  constructor(private readonly db: SqliteDatabase) {}

  list(query: SongQuery = {}): Song[] {
    const clauses: string[] = [];
    const params: Record<string, unknown> = {};

    if (query.search && query.search.trim().length > 0) {
      params.q = likePattern(query.search.trim());
      clauses.push(
        `(title LIKE @q ESCAPE '\\' OR author LIKE @q ESCAPE '\\' OR slides_json LIKE @q ESCAPE '\\')`,
      );
    }
    if (query.category && query.category.trim().length > 0) {
      params.category = query.category.trim();
      clauses.push('category = @category COLLATE NOCASE');
    }
    if (typeof query.themeId === 'number') {
      params.themeId = query.themeId;
      clauses.push('theme_id = @themeId');
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const limit =
      typeof query.limit === 'number' ? `LIMIT ${Math.max(1, Math.floor(query.limit))}` : '';
    const offset =
      typeof query.offset === 'number' ? `OFFSET ${Math.max(0, Math.floor(query.offset))}` : '';

    const sql = `SELECT ${SELECT_COLUMNS} FROM songs ${where} ORDER BY title COLLATE NOCASE ASC ${limit} ${offset}`;
    const rows = this.db.prepare(sql).all(params) as SongRow[];
    return rows.map(rowToSong);
  }

  findById(id: number): Song | null {
    const row = this.db.prepare(`SELECT ${SELECT_COLUMNS} FROM songs WHERE id = ?`).get(id) as
      SongRow | undefined;
    return row ? rowToSong(row) : null;
  }

  create(input: SongInput): Song {
    const timestamp = nowIso();
    const sections = normalizeSections(input.sections);
    const statement = this.db.prepare(`
      INSERT INTO songs (
        title, author, copyright, ccli_number, slides_json, default_background,
        category, notes, song_key, tempo, theme_id, is_sample, created_at, updated_at
      ) VALUES (
        @title, @author, @copyright, @ccliNumber, @slidesJson, @defaultBackground,
        @category, @notes, @songKey, @tempo, @themeId, @isSample, @createdAt, @updatedAt
      )
    `);

    const info = statement.run({
      title: input.title.trim(),
      author: (input.author ?? '').trim(),
      copyright: (input.copyright ?? '').trim(),
      ccliNumber: input.ccliNumber ?? null,
      slidesJson: JSON.stringify(sections),
      defaultBackground: input.defaultBackground ?? null,
      category: (input.category ?? '').trim(),
      notes: input.notes ?? '',
      songKey: (input.songKey ?? '').trim(),
      tempo: (input.tempo ?? '').trim(),
      themeId: input.themeId ?? null,
      isSample: 0,
      createdAt: timestamp,
      updatedAt: timestamp,
    });

    const created = this.findById(Number(info.lastInsertRowid));
    if (!created) throw new AppError('DATABASE', 'The song could not be saved.');
    return created;
  }

  /** Merge a partial change onto the stored song and persist the complete record. */
  update(id: number, input: Partial<SongInput>): Song {
    const existing = this.findById(id);
    if (!existing) throw new AppError('NOT_FOUND', 'That song no longer exists.');

    const merged = {
      title: (input.title ?? existing.title).trim(),
      author: input.author ?? existing.author,
      copyright: input.copyright ?? existing.copyright,
      ccliNumber: input.ccliNumber === undefined ? existing.ccliNumber : input.ccliNumber,
      sections: normalizeSections(input.sections ?? existing.sections),
      defaultBackground:
        input.defaultBackground === undefined
          ? existing.defaultBackground
          : input.defaultBackground,
      category: input.category ?? existing.category,
      notes: input.notes ?? existing.notes,
      songKey: input.songKey ?? existing.songKey,
      tempo: input.tempo ?? existing.tempo,
      themeId: input.themeId === undefined ? existing.themeId : input.themeId,
      updatedAt: nowIso(),
    };

    if (merged.title.length === 0) {
      throw new AppError('VALIDATION', 'A song needs a title.');
    }

    this.db
      .prepare(
        `UPDATE songs SET
          title = @title,
          author = @author,
          copyright = @copyright,
          ccli_number = @ccliNumber,
          slides_json = @slidesJson,
          default_background = @defaultBackground,
          category = @category,
          notes = @notes,
          song_key = @songKey,
          tempo = @tempo,
          theme_id = @themeId,
          updated_at = @updatedAt
        WHERE id = @id`,
      )
      .run({
        id,
        title: merged.title,
        author: merged.author,
        copyright: merged.copyright,
        ccliNumber: merged.ccliNumber,
        slidesJson: JSON.stringify(merged.sections),
        defaultBackground: merged.defaultBackground,
        category: merged.category,
        notes: merged.notes,
        songKey: merged.songKey,
        tempo: merged.tempo,
        themeId: merged.themeId,
        updatedAt: merged.updatedAt,
      });

    const updated = this.findById(id);
    if (!updated) throw new AppError('DATABASE', 'The song could not be saved.');
    return updated;
  }

  remove(id: number): void {
    const info = this.db.prepare('DELETE FROM songs WHERE id = ?').run(id);
    if (info.changes === 0) {
      throw new AppError('NOT_FOUND', 'That song no longer exists.');
    }
  }

  duplicate(id: number): Song {
    const existing = this.findById(id);
    if (!existing) throw new AppError('NOT_FOUND', 'That song no longer exists.');
    const copyTitle = `${existing.title} (copy)`;
    return this.create({
      title: copyTitle,
      author: existing.author,
      copyright: existing.copyright,
      ccliNumber: existing.ccliNumber,
      category: existing.category,
      notes: existing.notes,
      songKey: existing.songKey,
      tempo: existing.tempo,
      defaultBackground: existing.defaultBackground,
      themeId: existing.themeId,
      sections: existing.sections.map((section) => ({ ...section, id: createSectionId() })),
    });
  }

  categories(): string[] {
    const rows = this.db
      .prepare(
        `SELECT DISTINCT category FROM songs WHERE category <> '' ORDER BY category COLLATE NOCASE`,
      )
      .all() as Array<{ category: string }>;
    return rows.map((row) => row.category);
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS count FROM songs').get() as { count: number };
    return row.count;
  }

  /** Used by the seeder to avoid inserting sample songs twice. */
  countSamples(): number {
    const row = this.db
      .prepare('SELECT COUNT(*) AS count FROM songs WHERE is_sample = 1')
      .get() as {
      count: number;
    };
    return row.count;
  }
}

function rowToSong(row: SongRow): Song {
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    copyright: row.copyright,
    ccliNumber: row.ccli_number,
    category: row.category,
    notes: row.notes,
    songKey: row.song_key,
    tempo: row.tempo,
    sections: parseSections(row.slides_json),
    defaultBackground: row.default_background,
    themeId: row.theme_id,
    isSample: row.is_sample === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function parseSections(raw: string): SongSection[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return normalizeSections(parsed as SongSection[]);
  } catch {
    return [];
  }
}
