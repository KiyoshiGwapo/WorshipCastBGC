import { ArrowLeft, SearchX } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { useBibleStore } from '../store/bible-store';

/** Keyword search results across the local translation. */
export function BibleSearchResults() {
  const result = useBibleStore((state) => state.searchResult);
  const searchText = useBibleStore((state) => state.searchText);
  const clearSearch = useBibleStore((state) => state.clearSearch);
  const store = useBibleStore();

  const openVerse = async (book: string, chapter: number, verse: number) => {
    clearSearch();
    await store.selectBook(book);
    await store.selectChapter(chapter);
    store.selectVerse(verse);
  };

  if (!result) return null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2">
        <div>
          <p className="text-sm font-semibold">Results for “{searchText}”</p>
          <p className="text-[11px] text-content-faint">
            {result.total.toLocaleString()} verse{result.total === 1 ? '' : 's'} found
            {result.total > result.verses.length
              ? ` · showing the first ${result.verses.length}`
              : ''}
          </p>
        </div>
        <Button size="sm" variant="ghost" icon={<ArrowLeft size={13} />} onClick={clearSearch}>
          Back to reading
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {result.verses.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No verses matched"
            description="Try a shorter phrase, or check that the right translation is selected."
          />
        ) : (
          <ul className="space-y-1">
            {result.verses.map((verse) => (
              <li key={verse.id}>
                <button
                  type="button"
                  onClick={() => void openVerse(verse.book, verse.chapter, verse.verse)}
                  className="w-full rounded-lg px-3 py-2 text-left hover:bg-surface-850"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-accent-300">
                    {verse.book} {verse.chapter}:{verse.verse}
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed text-content-muted">{verse.text}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
