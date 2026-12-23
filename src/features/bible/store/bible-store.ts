import { create } from 'zustand';
import type {
  BibleBook,
  BiblePassage,
  BibleSearchResult,
  BibleTranslation,
  BibleVerse,
} from '@shared/models';
import { api } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';

interface VerseSelection {
  start: number;
  end: number;
}

/** Verses per search page. The API returns the total, so paging stays accurate. */
export const SEARCH_PAGE_SIZE = 50;

interface BibleState {
  translations: BibleTranslation[];
  translation: string;
  books: BibleBook[];
  book: string;
  chapters: number[];
  chapter: number;
  verses: BibleVerse[];
  selection: VerseSelection | null;
  searchText: string;
  searchResult: BibleSearchResult | null;
  loading: boolean;
  hasBible: boolean;

  init: () => Promise<void>;
  selectTranslation: (translation: string) => Promise<void>;
  selectBook: (book: string) => Promise<void>;
  selectChapter: (chapter: number) => Promise<void>;
  selectVerse: (verse: number, extend?: boolean) => void;
  search: (text: string, offset?: number) => Promise<void>;
  goToSearchPage: (offset: number) => Promise<void>;
  clearSearch: () => void;
  importDataset: () => Promise<void>;
  removeTranslation: (translation: string) => Promise<void>;
}

/**
 * Offline Bible browsing state.
 * Every query goes through the main-process BibleService, which reads the local
 * SQLite translation — no network access is involved.
 */
export const useBibleStore = create<BibleState>((set, get) => ({
  translations: [],
  translation: '',
  books: [],
  book: '',
  chapters: [],
  chapter: 1,
  verses: [],
  selection: null,
  searchText: '',
  searchResult: null,
  loading: false,
  hasBible: false,

  init: async () => {
    set({ loading: true });
    try {
      const translations = await api.bible.translations();
      if (translations.length === 0) {
        set({ translations: [], hasBible: false, loading: false });
        return;
      }
      const settings = await api.settings.get();
      const preferred =
        translations.find((entry) => entry.id === settings.defaultBibleTranslation) ??
        translations[0];
      await get().selectTranslation(preferred.id);
      set({ translations, hasBible: true });
    } catch (error) {
      set({ loading: false, hasBible: false });
      toast.error(errorMessage(error, 'The Bible database could not be opened.'));
    }
  },

  selectTranslation: async (translation) => {
    const { book: lastBook, chapter: lastChapter, selection: lastSelection } = get();
    set({ loading: true, translation, searchResult: null });
    try {
      const books = await api.bible.books(translation);
      // Keep the open book when the new translation has it, so comparing the same
      // verse in two translations does not start again at the first book.
      const book = books.some((entry) => entry.book === lastBook)
        ? lastBook
        : (books[0]?.book ?? '');
      if (!book) {
        set({
          books: [],
          book: '',
          chapters: [],
          chapter: 1,
          verses: [],
          selection: null,
          loading: false,
        });
        return;
      }
      if (book !== lastBook) {
        set({ books, book, loading: false });
        await get().selectBook(book);
        return;
      }

      // Chapter numbers are the same across translations, so the open chapter stays.
      const chapters = await api.bible.chapters(book, translation);
      const chapter = chapters.includes(lastChapter) ? lastChapter : (chapters[0] ?? 1);
      set({ books, chapters, chapter, verses: [], selection: null, loading: false });
      await get().selectChapter(chapter);

      // Verse numbers usually match too, so the same verses stay selected. When the
      // chapter numbers the verses differently, the passage starts unselected.
      const verseNumbers = new Set(get().verses.map((verse) => verse.verse));
      if (
        lastSelection &&
        verseNumbers.has(lastSelection.start) &&
        verseNumbers.has(lastSelection.end)
      ) {
        set({ selection: { start: lastSelection.start, end: lastSelection.end } });
      }
    } catch (error) {
      set({ loading: false });
      toast.error(errorMessage(error, 'That translation could not be loaded.'));
    }
  },

  selectBook: async (book) => {
    set({ book, searchResult: null });
    try {
      const { translation } = get();
      const chapters = await api.bible.chapters(book, translation);
      const chapter = chapters[0] ?? 1;
      set({ chapters, chapter, verses: [], selection: null });
      await get().selectChapter(chapter);
    } catch (error) {
      toast.error(errorMessage(error, 'That book could not be opened.'));
    }
  },

  selectChapter: async (chapter) => {
    set({ chapter, selection: null });
    try {
      const { book, translation } = get();
      const verses = await api.bible.verses(book, chapter, translation);
      set({ verses });
    } catch (error) {
      toast.error(errorMessage(error, 'That chapter could not be opened.'));
    }
  },

  selectVerse: (verse, extend = false) => {
    const current = get().selection;
    if (!extend || !current) {
      set({ selection: { start: verse, end: verse } });
      return;
    }
    const start = Math.min(current.start, verse);
    const end = Math.max(current.start, verse);
    set({ selection: { start, end } });
  },

  search: async (text, offset = 0) => {
    const query = text.trim();
    if (query.length === 0) {
      set({ searchResult: null, searchText: '' });
      return;
    }
    set({ loading: true, searchText: query });
    try {
      const result = await api.bible.search({
        text: query,
        translation: get().translation,
        limit: SEARCH_PAGE_SIZE,
        offset: Math.max(0, offset),
      });
      set({ searchResult: result, loading: false });
    } catch (error) {
      set({ loading: false });
      toast.error(errorMessage(error, 'The Bible search could not be completed.'));
    }
  },

  goToSearchPage: async (offset) => {
    const { searchText, searchResult } = get();
    if (!searchText || !searchResult) return;
    await get().search(searchText, offset);
  },

  clearSearch: () => set({ searchResult: null, searchText: '' }),

  importDataset: async () => {
    try {
      const result = await api.bible.importDataset();
      if (!result) return;
      toast.success(`Imported ${result.translation} (${result.verses.toLocaleString()} verses).`);
      await get().init();
    } catch (error) {
      toast.error(errorMessage(error, 'The Bible dataset could not be imported.'));
    }
  },

  removeTranslation: async (translation) => {
    try {
      const nextDefault = await api.bible.removeTranslation(translation);
      // Clear the reading state first so no verse from the removed translation stays
      // on screen if the next load fails. init() then picks another translation, or
      // marks the module empty when this was the last one.
      set({
        translation: '',
        books: [],
        book: '',
        chapters: [],
        verses: [],
        selection: null,
        searchResult: null,
        searchText: '',
      });
      await get().init();
      toast.success(`Removed ${translation}. The default Bible translation is now ${nextDefault}.`);
    } catch (error) {
      toast.error(errorMessage(error, 'That translation could not be removed.'));
    }
  },
}));

/** Build a passage object for the current chapter and selection. */
export function currentPassage(state: BibleState): BiblePassage | null {
  if (state.verses.length === 0) return null;
  const selection = state.selection ?? { start: state.verses[0].verse, end: state.verses[0].verse };
  const verses = state.verses.filter(
    (verse) => verse.verse >= selection.start && verse.verse <= selection.end,
  );
  if (verses.length === 0) return null;
  return {
    translation: state.translation,
    book: state.book,
    chapter: state.chapter,
    startVerse: verses[0].verse,
    endVerse: verses[verses.length - 1].verse,
    verses,
  };
}
