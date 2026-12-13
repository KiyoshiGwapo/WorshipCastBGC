import { ArrowLeft, ChevronLeft, ChevronRight, SearchX } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { useBibleStore } from '../store/bible-store';

/** Keyword search results across the local translation, one page at a time. */
export function BibleSearchResults() {
  const result = useBibleStore((state) => state.searchResult);
  const searchText = useBibleStore((state) => state.searchText);
  const clearSearch = useBibleStore((state) => state.clearSearch);
  const goToSearchPage = useBibleStore((state) => state.goToSearchPage);
  const store = useBibleStore();
  const listRef = useRef<HTMLDivElement>(null);

  const offset = result?.offset ?? 0;

  // A new page must start at its first verse, not where the last page stopped.
  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 });
  }, [offset, searchText]);

  const openVerse = async (book: string, chapter: number, verse: number) => {
    clearSearch();
    await store.selectBook(book);
    await store.selectChapter(chapter);
    store.selectVerse(verse);
  };

  if (!result) return null;

  const first = result.total === 0 ? 0 : offset + 1;
  const last = offset + result.verses.length;
  const hasPrevious = offset > 0;
  const hasNext = last < result.total;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-2">
        <div>
          <p className="text-sm font-semibold">Results for “{searchText}”</p>
          <p className="text-[11px] text-content-faint">
            {result.total.toLocaleString()} verse{result.total === 1 ? '' : 's'} found
            {result.total > 0
              ? ` · showing ${first.toLocaleString()}–${last.toLocaleString()}`
              : ''}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            icon={<ChevronLeft size={13} />}
            disabled={!hasPrevious}
            onClick={() => void goToSearchPage(offset - result.limit)}
          >
            Previous
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!hasNext}
            onClick={() => void goToSearchPage(offset + result.limit)}
          >
            Next
            <ChevronRight size={13} />
          </Button>
          <Button size="sm" variant="ghost" icon={<ArrowLeft size={13} />} onClick={clearSearch}>
            Back to reading
          </Button>
        </div>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto p-3">
        {result.total === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No verses matched"
            description="Try a shorter phrase, or check that the right translation is selected."
          />
        ) : result.verses.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="This page has no verses"
            description="The results changed since this page was loaded, so it is now past the end."
            action={
              <Button size="sm" variant="secondary" onClick={() => void goToSearchPage(0)}>
                Go to the first page
              </Button>
            }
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
