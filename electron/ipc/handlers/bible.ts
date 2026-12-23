import { IPC } from '../../../shared/channels';
import type { BibleImportResult } from '../../../shared/api';
import type { AppContext } from '../../types/context';
import { pickFile } from '../../utils/dialogs';
import {
  bibleBookQuerySchema,
  bibleChapterQuerySchema,
  biblePassageSchema,
  bibleSearchSchema,
  bibleTranslationSchema,
  bibleVerseQuerySchema,
} from '../schemas';
import { handleIpc } from '../validate';

/** Offline scripture IPC: browsing, search and dataset import. */
export function registerBibleHandlers(context: AppContext): void {
  const bible = context.services.bible;

  handleIpc(IPC.bible.translations, null, () => bible.translations());

  handleIpc(IPC.bible.books, bibleBookQuerySchema, (query) => bible.books(query?.translation));

  handleIpc(IPC.bible.chapters, bibleChapterQuerySchema, (input) =>
    bible.chapters(input.book, input.translation),
  );

  handleIpc(IPC.bible.verses, bibleVerseQuerySchema, (input) =>
    bible.verses(input.book, input.chapter, input.translation),
  );

  handleIpc(IPC.bible.passage, biblePassageSchema, (input) => bible.passage(input));

  handleIpc(IPC.bible.search, bibleSearchSchema, (input) => bible.search(input));

  handleIpc(IPC.bible.importDataset, null, async (): Promise<BibleImportResult | null> => {
    // The NVI/NIV are copyrighted by Biblica, so the app never bundles or downloads
    // them. The operator imports the file they are licensed to use.
    const filePath = await pickFile({
      title: 'Import your licensed Bible translation (JSON) — NVI/NIV are not bundled',
      filters: [{ name: 'Bible dataset (JSON)', extensions: ['json'] }],
    });
    if (!filePath) return null;
    const result = bible.importFromFile(filePath);
    return {
      translation: result.translation,
      verses: result.verses,
      fileName: result.fileName,
    };
  });

  // Returns the translation that is the default afterwards, so the operator can be
  // told which one service items will use now.
  handleIpc(IPC.bible.removeTranslation, bibleTranslationSchema, (input) =>
    bible.removeTranslation(input.translation),
  );
}
