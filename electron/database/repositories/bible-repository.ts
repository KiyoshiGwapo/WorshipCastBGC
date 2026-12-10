import type {
  BibleBook,
  BiblePassage,
  BibleSearchQuery,
  BibleSearchResult,
  BibleTranslation,
  BibleVerse,
} from '../../../shared/models';
import { AppError } from '../../utils/errors';
import {
  canonicalBookName,
  getBookPosition,
  getTestament,
  normalizeBookName,
} from '../canonical-books';
import { BIBLE_TRANSLATION_KJV } from '../../../shared/constants';
import { likePattern, nowIso, type SqliteDatabase } from '../connection';

export interface ImportBook {
  name: string;
  chapters: string[][];
}

export interface BibleDataset {
  translation: string;
  name: string;
  license: string;
  books: ImportBook[];
}

interface VerseRow {
  id: number;
  translation: string;
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

const MAX_SEARCH_LIMIT = 200;

/**
 * Local scripture storage and search.
 *
 * Verses are stored per translation; search uses parameterised `LIKE` queries over
 * an indexed table. A whole KJV fits comfortably in memory-cached pages, so this
 * stays well under 50 ms even on modest church laptops.
 */
export class BibleRepository {
  constructor(private readonly db: SqliteDatabase) {}

  translations(): BibleTranslation[] {
    const rows = this.db
      .prepare(
        `SELECT id, name, license, verse_count FROM bible_translations ORDER BY name COLLATE NOCASE ASC`,
      )
      .all() as Array<{ id: string; name: string; license: string; verse_count: number }>;

    if (rows.length > 0) {
      return rows.map((row) => ({
        id: row.id,
        name: row.name,
        license: row.license,
        verseCount: this.verseCount(row.id),
      }));
    }

    // Older databases may contain verses without translation metadata.
    const fallback = this.db
      .prepare('SELECT DISTINCT translation FROM bible_verses ORDER BY translation')
      .all() as Array<{ translation: string }>;
    return fallback.map((row) => ({
      id: row.translation,
      name: row.translation,
      license: '',
      verseCount: this.verseCount(row.translation),
    }));
  }

  books(translation: string): BibleBook[] {
    const rows = this.db
      .prepare(
        `SELECT book, MAX(chapter) AS chapters, COUNT(*) AS verseCount, MIN(book_position) AS position
         FROM bible_verses WHERE translation = ?
         GROUP BY book ORDER BY position ASC`,
      )
      .all(translation) as Array<{ book: string; chapters: number; verseCount: number }>;
    return rows.map((row) => ({
      book: row.book,
      chapters: row.chapters,
      verseCount: row.verseCount,
    }));
  }

  chapters(book: string, translation: string): number[] {
    const rows = this.db
      .prepare(
        `SELECT DISTINCT chapter FROM bible_verses
         WHERE translation = ? AND book = ? COLLATE NOCASE ORDER BY chapter ASC`,
      )
      .all(translation, book) as Array<{ chapter: number }>;
    return rows.map((row) => row.chapter);
  }

  verses(book: string, chapter: number, translation: string): BibleVerse[] {
    const rows = this.db
      .prepare(
        `SELECT id, translation, book, chapter, verse, text FROM bible_verses
         WHERE translation = ? AND book = ? COLLATE NOCASE AND chapter = ?
         ORDER BY verse ASC`,
      )
      .all(translation, book, chapter) as VerseRow[];
    return rows.map(rowToVerse);
  }

  passage(input: {
    book: string;
    chapter: number;
    startVerse: number;
    endVerse: number;
    translation: string;
  }): BiblePassage | null {
    const rows = this.db
      .prepare(
        `SELECT id, translation, book, chapter, verse, text FROM bible_verses
         WHERE translation = ? AND book = ? COLLATE NOCASE AND chapter = ?
           AND verse BETWEEN ? AND ?
         ORDER BY verse ASC`,
      )
      .all(
        input.translation,
        input.book,
        input.chapter,
        Math.min(input.startVerse, input.endVerse),
        Math.max(input.startVerse, input.endVerse),
      ) as VerseRow[];

    if (rows.length === 0) return null;
    const verses = rows.map(rowToVerse);
    return {
      translation: input.translation,
      book: verses[0].book,
      chapter: input.chapter,
      startVerse: verses[0].verse,
      endVerse: verses[verses.length - 1].verse,
      verses,
    };
  }

  search(query: BibleSearchQuery): BibleSearchResult {
    const limit = Math.min(Math.max(1, query.limit ?? 50), MAX_SEARCH_LIMIT);
    const offset = Math.max(0, query.offset ?? 0);
    const term = query.text.trim();
    if (term.length === 0) {
      return { verses: [], total: 0, limit, offset };
    }

    // Each word is matched on its own, so the words can come in any order:
    // "God loved" finds "God so loved the world". The cap stops one query from
    // building too many LIKE clauses.
    const words = [...new Set(term.split(/\s+/).filter((word) => word.length > 0))].slice(0, 12);
    const params: Record<string, unknown> = {};
    const clauses = words.map((word, index) => {
      params[`q${index}`] = likePattern(word);
      return `text LIKE @q${index} ESCAPE '\\'`;
    });

    if (query.translation) {
      clauses.push('translation = @translation');
      params.translation = query.translation;
    }
    if (query.book && query.book.trim().length > 0) {
      clauses.push('book = @book COLLATE NOCASE');
      params.book = query.book.trim();
    }
    if (query.testament) {
      clauses.push('testament = @testament');
      params.testament = query.testament;
    }

    const where = clauses.join(' AND ');
    const totalRow = this.db
      .prepare(`SELECT COUNT(*) AS count FROM bible_verses WHERE ${where}`)
      .get(params) as { count: number };

    const rows = this.db
      .prepare(
        `SELECT id, translation, book, chapter, verse, text FROM bible_verses
         WHERE ${where}
         ORDER BY translation ASC, book_position ASC, chapter ASC, verse ASC
         LIMIT @limit OFFSET @offset`,
      )
      .all({ ...params, limit, offset }) as VerseRow[];

    return { verses: rows.map(rowToVerse), total: totalRow.count, limit, offset };
  }

  /**
   * Replace (or create) a translation from an already-parsed dataset.
   * Runs in a single transaction so a failed import leaves the database untouched.
   */
  importDataset(dataset: BibleDataset): { verses: number } {
    const translation = dataset.translation.trim().toUpperCase();
    if (!translation) {
      throw new AppError('IMPORT_INVALID', 'The Bible dataset is missing a translation code.');
    }
    if (dataset.books.length === 0) {
      throw new AppError('IMPORT_INVALID', 'The Bible dataset does not contain any books.');
    }

    const insert = this.db.prepare(
      `INSERT INTO bible_verses (translation, book, chapter, verse, text, book_position, testament)
       VALUES (@translation, @book, @chapter, @verse, @text, @position, @testament)
       ON CONFLICT(translation, book, chapter, verse) DO UPDATE SET text = excluded.text`,
    );
    const deleteExisting = this.db.prepare('DELETE FROM bible_verses WHERE translation = ?');
    const upsertMeta = this.db.prepare(
      `INSERT INTO bible_translations (id, name, license, verse_count, imported_at)
       VALUES (@id, @name, @license, @count, @importedAt)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, license = excluded.license,
         verse_count = excluded.verse_count, imported_at = excluded.imported_at`,
    );

    const importAll = this.db.transaction(() => {
      deleteExisting.run(translation);
      let count = 0;
      for (const book of dataset.books) {
        const bookName = book.name.trim();
        if (!bookName || !Array.isArray(book.chapters)) continue;
        const position = getBookPosition(bookName);
        const testament = getTestament(bookName);
        book.chapters.forEach((verses, chapterIndex) => {
          if (!Array.isArray(verses)) return;
          verses.forEach((text, verseIndex) => {
            const clean = typeof text === 'string' ? text.trim() : '';
            if (!clean) return;
            insert.run({
              translation,
              book: bookName,
              chapter: chapterIndex + 1,
              verse: verseIndex + 1,
              text: clean,
              position,
              testament,
            });
            count += 1;
          });
        });
      }
      // Raising inside the transaction rolls everything back, so a malformed dataset
      // never leaves an empty translation behind.
      if (count === 0) {
        throw new AppError('IMPORT_INVALID', 'No verses could be read from that Bible dataset.');
      }
      upsertMeta.run({
        id: translation,
        name: dataset.name || translation,
        license: dataset.license || '',
        count,
        importedAt: nowIso(),
      });
      return count;
    });

    return { verses: importAll() };
  }

  /**
   * Remove one translation. The bundled King James Version stays, so the app always
   * has an English Bible even when the operator removes everything else.
   */
  removeTranslation(translation: string): void {
    if (translation.trim().toUpperCase() === BIBLE_TRANSLATION_KJV) {
      throw new AppError(
        'VALIDATION',
        'The King James Version is the built-in English Bible, so it cannot be removed. Import another English translation to use beside it.',
      );
    }
    this.db.transaction(() => {
      this.db.prepare('DELETE FROM bible_verses WHERE translation = ?').run(translation);
      this.db.prepare('DELETE FROM bible_translations WHERE id = ?').run(translation);
    })();
  }

  verseCount(translation: string): number {
    const row = this.db
      .prepare('SELECT COUNT(*) AS count FROM bible_verses WHERE translation = ?')
      .get(translation) as { count: number };
    return row.count;
  }

  hasTranslation(translation: string): boolean {
    return this.verseCount(translation) > 0;
  }

  /** Total verses across all translations, used by the dashboard. */
  totalVerses(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS count FROM bible_verses').get() as {
      count: number;
    };
    return row.count;
  }

  /** Resolve a free-text reference such as "John 3:16" or "Ps 23". */
  parseReference(reference: string, translation: string): BiblePassage | null {
    const match = reference
      .trim()
      .match(/^([1-3]?\s*[A-Za-z][A-Za-z. ]*?)\s*(\d+)(?::(\d+)(?:\s*-\s*(\d+))?)?$/);
    if (!match) return null;
    const bookInput = match[1].replace(/\./g, '').trim();
    const chapter = Number(match[2]);
    const start = match[3] ? Number(match[3]) : 1;
    const end = match[4] ? Number(match[4]) : start;

    // Imported translations store canonical English book names, but the operator may
    // type the name in the language of the text ("Juan 3:16" in an NVI). Resolving the
    // alias first keeps references working for both languages.
    const canonical = canonicalBookName(bookInput);
    const bookRow = this.db
      .prepare(
        `SELECT book FROM bible_verses WHERE translation = ? AND
         (book = ? COLLATE NOCASE OR book = ? COLLATE NOCASE OR book LIKE ? ESCAPE '\\')
         LIMIT 1`,
      )
      .get(translation, canonical, bookInput, `${normalizeBookName(bookInput)}%`) as
      { book: string } | undefined;
    if (!bookRow) return null;

    return this.passage({
      book: bookRow.book,
      chapter,
      startVerse: start,
      endVerse: end,
      translation,
    });
  }
}

function rowToVerse(row: VerseRow): BibleVerse {
  return {
    id: row.id,
    translation: row.translation,
    book: row.book,
    chapter: row.chapter,
    verse: row.verse,
    text: row.text,
  };
}
