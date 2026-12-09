import { ArrowRight, BookOpen } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { useBibleStore } from '../store/bible-store';

const OT_BOOK_COUNT = 39;

/**
 * Translation, book and chapter navigation.
 * Books are listed in canonical order and split into Old/New Testament groups.
 */
export function BibleNavigator() {
  const translations = useBibleStore((state) => state.translations);
  const translation = useBibleStore((state) => state.translation);
  const books = useBibleStore((state) => state.books);
  const book = useBibleStore((state) => state.book);
  const chapters = useBibleStore((state) => state.chapters);
  const chapter = useBibleStore((state) => state.chapter);
  const store = useBibleStore();

  const selectedTranslation = translations.find((entry) => entry.id === translation);

  const oldTestament = books.slice(0, OT_BOOK_COUNT);
  const newTestament = books.slice(OT_BOOK_COUNT);

  const step = (direction: -1 | 1) => {
    const index = chapters.indexOf(chapter);
    const next = chapters[index + direction];
    if (next) void store.selectChapter(next);
  };

  return (
    <div className="w-64 shrink-0 space-y-3 overflow-y-auto border-r border-white/[0.06] bg-surface-900 p-3">
      <div>
        <label className="label" htmlFor="bible-translation">
          Translation
        </label>
        <select
          id="bible-translation"
          className="input input-sm"
          value={translation}
          onChange={(event) => void store.selectTranslation(event.target.value)}
        >
          {translations.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.id} — {entry.name}
            </option>
          ))}
        </select>
        {/* The licence comes from the imported JSON file. Showing it here makes it clear
            which text is loaded and under what terms. */}
        <p className="mt-1 text-[11px] leading-relaxed text-content-faint">
          <span className="font-semibold text-content-muted">Licence:</span>{' '}
          {selectedTranslation?.license || 'No licence text stored with this translation.'}
        </p>
      </div>

      <div>
        <label className="label" htmlFor="bible-book">
          Book
        </label>
        <select
          id="bible-book"
          className="input input-sm"
          value={book}
          onChange={(event) => void store.selectBook(event.target.value)}
        >
          <optgroup label="Old Testament">
            {oldTestament.map((entry) => (
              <option key={entry.book} value={entry.book}>
                {entry.book}
              </option>
            ))}
          </optgroup>
          <optgroup label="New Testament">
            {newTestament.map((entry) => (
              <option key={entry.book} value={entry.book}>
                {entry.book}
              </option>
            ))}
          </optgroup>
        </select>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <span className="label mb-0">Chapter</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="rounded px-1 text-content-faint hover:text-content disabled:opacity-30"
              onClick={() => step(-1)}
              disabled={chapters.indexOf(chapter) <= 0}
              aria-label="Previous chapter"
            >
              ‹
            </button>
            <button
              type="button"
              className="rounded px-1 text-content-faint hover:text-content disabled:opacity-30"
              onClick={() => step(1)}
              disabled={chapters.indexOf(chapter) >= chapters.length - 1}
              aria-label="Next chapter"
            >
              ›
            </button>
          </div>
        </div>
        <div className="mt-1 grid max-h-48 grid-cols-5 gap-1 overflow-y-auto pr-1">
          {chapters.map((entry) => (
            <button
              key={entry}
              type="button"
              onClick={() => void store.selectChapter(entry)}
              className={
                entry === chapter
                  ? 'rounded bg-accent-500 py-1 text-xs font-semibold text-surface-950'
                  : 'rounded bg-surface-800 py-1 text-xs text-content-muted hover:bg-surface-700 hover:text-content'
              }
            >
              {entry}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-white/[0.06] bg-surface-850 p-2.5">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-content-muted">
          <BookOpen size={12} /> Reading
        </p>
        <p className="mt-1 text-sm font-medium">
          {book || '—'} {chapter}
        </p>
        <p className="mt-0.5 text-[11px] text-content-faint">
          Click a verse to select it. Click another verse to select a range.
        </p>
        <Button
          size="sm"
          variant="ghost"
          className="mt-2 w-full justify-between"
          onClick={() => void store.selectChapter(chapter)}
          icon={<ArrowRight size={13} />}
        >
          Reload chapter
        </Button>
      </div>
    </div>
  );
}
