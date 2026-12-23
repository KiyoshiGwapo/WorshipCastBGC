import { BookOpen, Download, Radio, Search, Upload } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Slide } from '@shared/models';
import { passageToLiveSlides } from '@shared/slide-builder';
import { formatPassageReference } from '@shared/text';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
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
          description="WorshipCastBGC ships with the King James Version (English) and the Reina-Valera 1909 (Spanish), installed on first launch. If they were removed, import a Bible dataset (JSON) to restore offline scripture."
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
        <p className="mx-auto max-w-lg px-6 pb-8 text-center text-caption leading-relaxed text-content-faint">
          The NVI and NIV are copyrighted by Biblica, so WorshipCastBGC does not include them and
          has no download for them. The operator must import a licensed NVI/NIV JSON file. Its book
          names may be in Spanish (Juan, Génesis) or English, and the licence text in the file is
          stored with the translation.
        </p>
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
                  placeholder="Search words (any order)"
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

      {/* Selection bar: keeps the passage and its actions visible without taking width
          from the scripture text. The live preview itself lives in the right panel. */}
      <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.06] bg-surface-900/40 px-4 py-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{reference || 'No passage selected'}</p>
          <p className="text-caption text-content-faint">
            {passage
              ? `${slides.length} slide${slides.length === 1 ? '' : 's'} from this passage`
              : 'Select a verse to build slides'}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void addToPresentation()}
            disabled={!passage}
          >
            Add to presentation
          </Button>
          <Button
            size="sm"
            variant="live"
            icon={<Radio size={13} />}
            onClick={() => void goLive()}
            disabled={!passage}
          >
            {live.isLive ? 'Take live' : 'Go Live'}
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        <BibleNavigator />
        {state.searchResult ? <BibleSearchResults /> : <BibleReader />}
      </div>
    </div>
  );
}
