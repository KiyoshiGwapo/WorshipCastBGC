import fs from 'node:fs';
import type {
  BibleBook,
  BiblePassage,
  BibleSearchQuery,
  BibleSearchResult,
  BibleTranslation,
  BibleVerse,
} from '../../shared/models';
import { BIBLE_TRANSLATION_KJV } from '../../shared/constants';
import { canonicalBookName, getBookPosition } from '../database/canonical-books';
import type {
  BibleDataset,
  BibleRepository,
  ImportBook,
} from '../database/repositories/bible-repository';
import { AppError } from '../utils/errors';
import { createLogger } from '../utils/logger';
import type { SettingsService } from './settings-service';

const log = createLogger('bible');

/**
 * Offline scripture: queries plus dataset import.
 *
 * Supported import formats (JSON):
 *  1. WorshipCastBGC format:
 *     { "translation": "KJV", "name": "King James Version", "license": "Public domain",
 *       "books": [{ "name": "Genesis", "chapters": [["verse one", "verse two"]] }] }
 *  2. Simple book array (common public datasets):
 *     [{ "abbrev": "gn", "name": "Genesis", "chapters": [["verse one"]] }]
 *  3. Scrollmapper style:
 *     { "translation": "KJV", "books": [{ "name": "Genesis",
 *       "chapters": [{ "chapter": 1, "verses": [{ "verse": 1, "text": "..." }] }] }] }
 *
 * Book names may be English or Spanish ("Juan", "Génesis", "Apocalipsis"), so a
 * licensed Spanish translation such as the NVI imports into canonical order. The app
 * never downloads or ships that text: the operator imports the file they licensed.
 */
export class BibleService {
  constructor(
    private readonly repository: BibleRepository,
    private readonly settings: SettingsService,
  ) {}

  translations(): BibleTranslation[] {
    return this.repository.translations();
  }

  books(translation?: string): BibleBook[] {
    const resolved = this.resolveTranslation(translation);
    return this.repository.books(resolved);
  }

  chapters(book: string, translation?: string): number[] {
    const resolved = this.resolveTranslation(translation);
    return this.repository.chapters(book, resolved);
  }

  verses(book: string, chapter: number, translation?: string): BibleVerse[] {
    const resolved = this.resolveTranslation(translation);
    if (!Number.isInteger(chapter) || chapter < 1) {
      throw new AppError('VALIDATION', 'Choose a valid chapter.');
    }
    return this.repository.verses(book, chapter, resolved);
  }

  passage(input: {
    book: string;
    chapter: number;
    startVerse: number;
    endVerse: number;
    translation?: string;
  }): BiblePassage {
    const resolved = this.resolveTranslation(input.translation);
    const passage = this.repository.passage({ ...input, translation: resolved });
    if (!passage) {
      throw new AppError('NOT_FOUND', 'That passage is not in the local Bible database.');
    }
    return passage;
  }

  search(query: BibleSearchQuery): BibleSearchResult {
    const resolved = {
      ...query,
      translation: query.translation ?? this.resolveTranslation(undefined),
    };
    return this.repository.search(resolved);
  }

  /** Import a dataset from disk. Replaces an existing translation with the same code. */
  importFromFile(filePath: string): { translation: string; verses: number; fileName: string } {
    if (!fs.existsSync(filePath)) {
      throw new AppError('IMPORT_INVALID', 'That Bible dataset file could not be found.');
    }
    const fileName = filePath.split(/[\\/]/).pop() ?? '';
    let parsed: unknown;
    try {
      parsed = JSON.parse(stripByteOrderMark(fs.readFileSync(filePath, 'utf8')));
    } catch (error) {
      log.error('Bible dataset is not valid JSON', error);
      throw new AppError(
        'IMPORT_INVALID',
        'That file is not valid JSON, so it could not be imported.',
      );
    }

    // Files exported by publishers often have no "translation" field. The file name is
    // then the only place the code can come from ("nvi.json" -> NVI).
    const dataset = parseBibleDataset(parsed, translationCodeFromFileName(fileName));
    const result = this.repository.importDataset(dataset);
    log.info(`Imported ${result.verses} verses for ${dataset.translation}`);
    return {
      ...result,
      translation: dataset.translation,
      fileName,
    };
  }

  /**
   * Remove a translation, then make sure the saved default still points at text that
   * is installed. Without this a service item would go live in a different
   * translation than the one the operator chose.
   * Returns the translation code that is the default after the removal.
   */
  removeTranslation(translation: string): string {
    this.repository.removeTranslation(translation);

    const installed = this.repository.translations();
    const current = this.settings.get().defaultBibleTranslation;
    if (installed.some((entry) => entry.id === current)) return current;

    const next =
      installed.find((entry) => entry.id === BIBLE_TRANSLATION_KJV)?.id ??
      installed[0]?.id ??
      BIBLE_TRANSLATION_KJV;
    this.settings.update({ defaultBibleTranslation: next });
    log.info(`Default Bible translation is now ${next}`);
    return next;
  }

  totalVerses(): number {
    return this.repository.totalVerses();
  }

  parseReference(reference: string, translation?: string): BiblePassage | null {
    return this.repository.parseReference(reference, this.resolveTranslation(translation));
  }

  /**
   * Pick the translation to use. Falls back to the first available translation, and
   * throws a clear message when no dataset has been imported yet.
   */
  resolveTranslation(requested?: string): string {
    if (requested && requested.trim().length > 0) {
      if (this.repository.hasTranslation(requested)) return requested;
      const available = this.repository.translations();
      if (available.length === 0) {
        throw new AppError(
          'NOT_FOUND',
          'No Bible translation is installed yet. Import a Bible dataset (JSON) from the Bible module. The NVI and NIV are not bundled and must be imported by the operator.',
        );
      }
      return available[0].id;
    }

    const available = this.repository.translations();
    if (available.length === 0) {
      throw new AppError(
        'NOT_FOUND',
        'No Bible translation is installed yet. Import a Bible dataset (JSON) from the Bible module. The NVI and NIV are not bundled and must be imported by the operator.',
      );
    }
    return available[0].id;
  }

  hasAnyTranslation(): boolean {
    return this.repository.translations().length > 0;
  }
}

/** Strip the UTF-8 byte-order mark that some publisher exports start with. */
function stripByteOrderMark(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** Translation code from a file name: `nvi.json` -> `NVI`, `_NVI.json` -> `NVI`. */
export function translationCodeFromFileName(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 8);
}

/** Parse any of the supported on-disk formats into the repository's dataset shape. */
export function parseBibleDataset(raw: unknown, fallbackTranslation?: string): BibleDataset {
  if (Array.isArray(raw)) {
    const books = raw
      .map((entry) => parseBookArrayEntry(entry))
      .filter((book): book is ImportBook => book !== null);
    if (books.length === 0) {
      throw new AppError(
        'IMPORT_INVALID',
        'That file does not contain any recognizable Bible books.',
      );
    }
    // An array has nowhere to store the translation code. Falling back to "KJV" here
    // would overwrite the bundled King James Version with someone else's text, so the
    // code must come from the file name or the file must declare it.
    const code = (fallbackTranslation ?? '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8);
    if (!code) {
      throw new AppError(
        'IMPORT_INVALID',
        'The dataset does not declare a translation code. Add "translation": "NVI" to the file, or name the file nvi.json.',
      );
    }
    return { translation: code, name: code, license: '', books };
  }

  if (!raw || typeof raw !== 'object') {
    throw new AppError('IMPORT_INVALID', 'That file does not contain a Bible dataset.');
  }

  const record = raw as Record<string, unknown>;
  const translation = firstString(
    record.translation,
    record.abbreviation,
    record.abbrev,
    record.id,
  );
  const name = firstString(record.name, record.title, record.translationName) || translation || '';
  const license = firstString(record.license, record.copyright, record.rights) || '';

  const rawBooks = Array.isArray(record.books) ? record.books : [];
  const books = rawBooks
    .map((entry) => parseBookObjectEntry(entry))
    .filter((book): book is ImportBook => book !== null);

  if (books.length === 0) {
    throw new AppError(
      'IMPORT_INVALID',
      'That file does not contain any recognizable Bible books. Expected a "books" array.',
    );
  }

  const code = (translation || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
  if (!code) {
    throw new AppError(
      'IMPORT_INVALID',
      'The dataset does not declare a translation code (for example "KJV" or "WEB").',
    );
  }

  return { translation: code, name: name || code, license, books };
}

function parseBookArrayEntry(entry: unknown): ImportBook | null {
  if (!entry || typeof entry !== 'object') return null;
  const record = entry as Record<string, unknown>;
  const name = firstString(record.name, record.book, record.abbrev);
  if (!name) return null;
  const chapters = parseChapters(record.chapters);
  if (!chapters) return null;
  return { name: canonicalBookName(name), chapters };
}

function parseBookObjectEntry(entry: unknown): ImportBook | null {
  if (!entry || typeof entry !== 'object') return null;
  const record = entry as Record<string, unknown>;
  const name = firstString(record.name, record.book);
  if (!name) return null;

  // Format 3: chapters are objects with a verses array. A chapter that is itself an
  // array is format 1 (`"chapters": [["verse one", "verse two"]]`), so it must not
  // be treated as a chapter object.
  if (
    Array.isArray(record.chapters) &&
    record.chapters.length > 0 &&
    record.chapters.every((chapter) => isPlainObject(chapter) && Array.isArray(chapter.verses))
  ) {
    const chapters: string[][] = [];
    for (const chapterEntry of record.chapters as Array<Record<string, unknown>>) {
      const verses = Array.isArray(chapterEntry.verses) ? chapterEntry.verses : [];
      const ordered: Array<{ verse: number; text: string }> = [];
      verses.forEach((verseEntry, index) => {
        if (typeof verseEntry === 'string') {
          ordered.push({ verse: index + 1, text: verseEntry });
          return;
        }
        if (verseEntry && typeof verseEntry === 'object') {
          const verseRecord = verseEntry as Record<string, unknown>;
          const verseNumber = Number(verseRecord.verse ?? index + 1);
          const text = firstString(verseRecord.text);
          if (text)
            ordered.push({ verse: Number.isFinite(verseNumber) ? verseNumber : index + 1, text });
        }
      });
      ordered.sort((a, b) => a.verse - b.verse);
      chapters.push(ordered.map((item) => item.text));
    }
    if (chapters.length === 0) return null;
    return { name: canonicalBookName(name), chapters };
  }

  const chapters = parseChapters(record.chapters);
  if (!chapters) return null;
  return { name: canonicalBookName(name), chapters };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function parseChapters(value: unknown): string[][] | null {
  if (!Array.isArray(value)) return null;
  const chapters: string[][] = [];
  for (const chapter of value) {
    if (!Array.isArray(chapter)) return null;
    chapters.push(
      chapter.map((verse) => (typeof verse === 'string' ? verse : String(verse ?? ''))),
    );
  }
  return chapters.length > 0 ? chapters : null;
}

function firstString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim().length > 0) return value.trim();
  }
  return '';
}

/** Exported for the dataset builder script and tests. */
export { getBookPosition };
