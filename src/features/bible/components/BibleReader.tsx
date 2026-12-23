import clsx from 'clsx';
import { MousePointerClick } from 'lucide-react';
import { useBibleStore } from '../store/bible-store';

/**
 * Chapter text with verse range selection.
 * Selecting a verse highlights it; selecting a second verse extends the range.
 */
export function BibleReader() {
  const verses = useBibleStore((state) => state.verses);
  const selection = useBibleStore((state) => state.selection);
  const book = useBibleStore((state) => state.book);
  const chapter = useBibleStore((state) => state.chapter);
  const translation = useBibleStore((state) => state.translation);
  const selectVerse = useBibleStore((state) => state.selectVerse);

  const isSelected = (verse: number) =>
    selection !== null && verse >= selection.start && verse <= selection.end;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/[0.06] bg-surface-950/95 px-4 py-2 backdrop-blur">
        <h2 className="text-sm font-semibold">
          {book || 'Select a book'} {chapter}
          <span className="ml-2 text-caption font-normal text-content-faint">{translation}</span>
        </h2>
        <p className="flex items-center gap-1 text-caption text-content-faint">
          <MousePointerClick size={12} /> Click verses to select a passage
        </p>
      </div>

      {verses.length === 0 ? (
        <p className="p-6 text-sm text-content-muted">No verses in this chapter.</p>
      ) : (
        <ol className="space-y-1 p-3">
          {verses.map((verse) => (
            <li key={verse.id}>
              <button
                type="button"
                onClick={(event) => selectVerse(verse.verse, event.shiftKey)}
                className={clsx(
                  'flex w-full gap-3 rounded-lg px-3 py-2 text-left transition-colors',
                  isSelected(verse.verse)
                    ? 'bg-accent-500/15 ring-1 ring-inset ring-accent-500/40'
                    : 'hover:bg-surface-850',
                )}
              >
                <span
                  className={clsx(
                    'mt-0.5 w-7 shrink-0 text-right text-caption font-semibold',
                    isSelected(verse.verse) ? 'text-accent-300' : 'text-content-faint',
                  )}
                >
                  {verse.verse}
                </span>
                <span className="text-[15px] leading-relaxed text-content">{verse.text}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
