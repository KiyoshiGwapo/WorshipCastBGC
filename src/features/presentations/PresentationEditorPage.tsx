import { ArrowLeft, Radio, Redo2, Undo2 } from 'lucide-react';
import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { useDefaultTheme } from '@/hooks/useDefaultTheme';
import { useLiveStore } from '@/stores/presentation-store';
import { SlideCanvas } from './components/SlideCanvas';
import { SlideInspector } from './components/SlideInspector';
import { SlideList } from './components/SlideList';
import { usePresentationStore } from './store/presentation-store';

/**
 * Slide editor: thumbnail rail, live-accurate canvas and appearance inspector.
 * Edits autosave; undo/redo works with Ctrl+Z / Ctrl+Y.
 */
export function PresentationEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const theme = useDefaultTheme();
  const store = usePresentationStore();
  const live = useLiveStore((state) => state.live);

  const presentationId = Number(id);

  useEffect(() => {
    if (Number.isFinite(presentationId)) {
      void usePresentationStore.getState().open(presentationId);
    }
    return () => usePresentationStore.getState().close();
  }, [presentationId]);

  // Autosave a dirty document after a short pause.
  useEffect(() => {
    if (!store.dirty || store.saving) return;
    const timer = setTimeout(() => {
      void usePresentationStore.getState().save();
    }, 800);
    return () => clearTimeout(timer);
  }, [store.dirty, store.saving, store.slides, store.presentation]);

  // Ctrl+Z / Ctrl+Y outside of text fields.
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const target = event.target as HTMLElement | null;
      if (
        target instanceof HTMLElement &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
      ) {
        return;
      }
      const state = usePresentationStore.getState();
      if (event.key.toLowerCase() === 'z') {
        event.preventDefault();
        state.undo();
      } else if (event.key.toLowerCase() === 'y') {
        event.preventDefault();
        state.redo();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const selectedSlide = store.slides.find((slide) => slide.id === store.selectedSlideId) ?? null;

  if (!store.presentation) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-sm text-content-muted">Opening presentation…</p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] bg-surface-900/60 px-4 py-2.5">
        <Button
          size="sm"
          variant="ghost"
          icon={<ArrowLeft size={14} />}
          onClick={() => {
            void store.save().then(() => navigate('/presentations'));
          }}
        >
          Library
        </Button>
        <input
          className="input input-sm min-w-0 flex-1 max-w-md text-sm font-semibold"
          value={store.presentation.title}
          onChange={(event) => store.setTitle(event.target.value)}
          aria-label="Presentation title"
        />
        <span className="text-caption text-content-faint">
          {store.saving ? 'Saving…' : store.dirty ? 'Unsaved changes' : 'Saved'}
        </span>
        <div className="ml-auto flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            icon={<Undo2 size={14} />}
            onClick={() => store.undo()}
            disabled={!store.canUndo()}
            title="Undo (Ctrl+Z)"
          />
          <Button
            size="sm"
            variant="ghost"
            icon={<Redo2 size={14} />}
            onClick={() => store.redo()}
            disabled={!store.canRedo()}
            title="Redo (Ctrl+Y)"
          />
          <Button
            size="sm"
            variant="live"
            icon={<Radio size={14} />}
            onClick={() => void store.goLive()}
          >
            {live.isLive &&
            live.sourceType === 'presentation' &&
            live.sourceId === store.presentation.id
              ? 'Refresh live'
              : 'Go Live'}
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <SlideList theme={theme} />
        {/* Below 1400px the settings go under the preview, or the live panel would cover them. */}
        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto min-[1400px]:flex-row min-[1400px]:overflow-hidden">
          <SlideCanvas slide={selectedSlide} theme={theme} />
          <SlideInspector slide={selectedSlide} theme={theme} />
        </div>
      </div>
    </div>
  );
}
