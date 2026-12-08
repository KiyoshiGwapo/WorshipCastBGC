import { BookOpen, Download, Radio, Search, Upload } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Slide } from '@shared/models';
import { passageToLiveSlides } from '@shared/slide-builder';
import { formatPassageReference } from '@shared/text';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { SlideStage } from '@/components/common/SlideStage';
import { useDefaultTheme } from '@/hooks/useDefaultTheme';
import { api } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';
import { useLiveStore } from '@/stores/presentation-store';
import { BibleNavigator } from './components/BibleNavigator';
import { BibleReader } from './components/BibleReader';
import { BibleSearchResults } from './components/BibleSearchResults';
import { currentPassage, useBibleStore } from './store/bible-store';

/**
 * Offline Bible module: browse a local translation, search it, preview a passage and
 * send it either straight to the projector or into a new presentation.
 */
export function BiblePage() {
  const state = useBibleStore();
  const theme = useDefaultTheme();
  const navigate = useNavigate();
  const live = useLiveStore((current) => current.live);
  const [query, setQuery] = useState('');

  useEffect(() => {
    void useBibleStore.getState().init();
  }, []);

  const passage = currentPassage(state);
  const slides = useMemo(
    () =>
      passage
        ? passageToLiveSlides(passage, { theme, mediaUrl: () => null, showReferences: true })
        : [],
    [passage, theme],
  );

  const reference = passage
    ? formatPassageReference(passage.book, passage.chapter, passage.startVerse, passage.endVerse)
    : '';

  const goLive = async () => {
    if (!passage) return;
    try {
      await api.live.loadPassage({
        book: passage.book,
        chapter: passage.chapter,
        startVerse: passage.startVerse,
        endVerse: passage.endVerse,
        translation: passage.translation,
      });
      toast.success(`${reference} is live.`);
    } catch (error) {
      toast.error(errorMessage(error, 'That passage could not be presented.'));
    }
  };

  const addToPresentation = async () => {
    if (!passage) return;
    try {
      const presentationSlides: Slide[] = slides.map((slide) => ({
        id: slide.id,
        kind: 'bible',
        title: slide.label,
        text: slide.text,
        reference: slide.reference,
        imagePath: null,
        videoPath: null,
        style: {},
        notes: '',
      }));
      const created = await api.presentations.create({
        title: `${reference} (${passage.translation})`,
        description: `Created from the Bible module on ${new Date().toLocaleDateString()}`,
        slides: presentationSlides,
      });
      toast.success(`Created presentation “${created.title}”.`);
      navigate(`/presentations/${created.id}`);
    } catch (error) {
      toast.error(errorMessage(error, 'The passage could not be added to a presentation.'));
    }
  };

  if (!state.hasBible) {
    return (
      <div className="flex h-full flex-col">
        <PageHeader
          title="Bible"
          subtitle="Offline scripture — no internet connection required"
          actions={
            <Button
              size="sm"
              variant="secondary"
              icon={<Upload size={14} />}
              onClick={() => void state.importDataset()}
            >
              Import translation
            </Button>
          }
        />
        <EmptyState
          icon={BookOpen}
          title="No Bible translation installed"
          description="WorshipCastBGC ships with a public-domain King James Version, but it is installed on first launch. If it was removed, import a KJV or WEB dataset (JSON) to restore offline scripture."
          action={
            <Button
              variant="primary"
              size="sm"
              icon={<Download size={14} />}
              onClick={() => void state.importDataset()}
            >
              Import a Bible dataset
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title="Bible"
        subtitle={`${state.translation} · ${state.translations.find((t) => t.id === state.translation)?.verseCount.toLocaleString() ?? 0} verses stored locally`}
        actions={
          <>
            <form
              className="flex items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void state.search(query);
              }}
            >
              <div className="relative">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-content-faint"
                />
                <input
                  className="input input-sm w-56 pl-8"
                  placeholder="Search words in scripture"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
              <Button size="sm" variant="secondary" type="submit">
                Search
              </Button>
            </form>
            <Button
              size="sm"
              variant="ghost"
              icon={<Upload size={14} />}
              onClick={() => void state.importDataset()}
            >
              Import
            </Button>
          </>
        }
      />

      <div className="flex min-h-0 flex-1">
        <BibleNavigator />
        {state.searchResult ? <BibleSearchResults /> : <BibleReader />}

        <div className="flex w-[340px] shrink-0 flex-col border-l border-surface-700 bg-surface-900/40">
          <div className="panel-header">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{reference || 'No passage selected'}</p>
              <p className="text-[11px] text-content-muted">
                {passage
                  ? `${slides.length} slide${slides.length === 1 ? '' : 's'} preview`
                  : 'Select a verse'}
              </p>
            </div>
          </div>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
            {slides.length === 0 ? (
              <p className="rounded-lg border border-dashed border-surface-600 p-6 text-center text-xs text-content-muted">
                Choose a chapter and click a verse to preview it here.
              </p>
            ) : (
              slides.map((slide) => (
                <div key={slide.id}>
                  <div className="slide-thumb">
                    <SlideStage slide={slide} />
                  </div>
                  <p className="mt-1 truncate text-[11px] text-content-faint">{slide.label}</p>
                </div>
              ))
            )}
          </div>
          <div className="space-y-2 border-t border-surface-700 p-3">
            <Button
              variant="live"
              className="w-full"
              icon={<Radio size={14} />}
              onClick={() => void goLive()}
              disabled={!passage}
            >
              {live.isLive ? 'Take live' : 'Go Live'}
            </Button>
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => void addToPresentation()}
              disabled={!passage}
            >
              Add to presentation
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
