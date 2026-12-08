import clsx from 'clsx';
import { Check, Copy, Palette, Plus, Save, Star, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { LiveSlide } from '@shared/models';
import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { SlideStage } from '@/components/common/SlideStage';
import { api } from '@/services/api';
import { useThemeStore } from './store/theme-store';
import { ThemeForm } from './components/ThemeForm';

const PREVIEW_TEXT =
  'Great is thy faithfulness, O God my Father\nThere is no shadow of turning with thee';

/** Theme library with live preview and full appearance editor. */
export function ThemesPage() {
  const store = useThemeStore();
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    void useThemeStore.getState().load();
  }, []);

  const selected = store.themes.find((theme) => theme.id === store.selectedId) ?? null;
  const readOnly = selected?.isBuiltIn ?? true;

  const previewSlide: LiveSlide = {
    id: 'theme-preview',
    kind: 'lyrics',
    label: 'Preview',
    text: PREVIEW_TEXT,
    reference: 'Sample lyric line — not a copyrighted song',
    imageUrl: store.settings.backgroundImage
      ? api.media.toUrl(store.settings.backgroundImage, 'image')
      : null,
    videoUrl: store.settings.backgroundVideo
      ? api.media.toUrl(store.settings.backgroundVideo, 'video')
      : null,
    style: store.settings,
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] bg-surface-900/60 px-4 py-2.5">
        <div>
          <h1 className="text-sm font-semibold">Themes</h1>
          <p className="text-[11px] text-content-faint">
            Fonts, colours, outlines, backgrounds and transitions for projected text
          </p>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            icon={<Plus size={13} />}
            onClick={() => void store.createTheme()}
          >
            New
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={<Copy size={13} />}
            disabled={!selected}
            onClick={() => selected && void store.duplicate(selected.id)}
          >
            Duplicate
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={<Star size={13} />}
            disabled={!selected || selected.isDefault}
            onClick={() => selected && void store.setDefault(selected.id)}
          >
            Set default
          </Button>
          <Button
            size="sm"
            variant="primary"
            icon={<Save size={13} />}
            disabled={readOnly || !store.dirty || store.saving}
            onClick={() => void store.save()}
          >
            {store.saving ? 'Saving…' : 'Save theme'}
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <div className="flex w-60 shrink-0 flex-col border-r border-white/[0.06] bg-surface-900">
          <p className="border-b border-white/[0.06] px-3 py-2 text-xs font-semibold uppercase tracking-wide text-content-muted">
            {store.themes.length} themes
          </p>
          <ul className="min-h-0 flex-1 overflow-y-auto p-2">
            {store.themes.map((theme) => (
              <li key={theme.id}>
                <button
                  type="button"
                  onClick={() => store.select(theme.id)}
                  className={clsx(
                    'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm',
                    theme.id === store.selectedId
                      ? 'bg-surface-750 shadow-[inset_2px_0_0_0_theme(colors.accent.500)]'
                      : 'hover:bg-surface-800',
                  )}
                >
                  <span
                    className="h-6 w-6 shrink-0 rounded border border-white/10"
                    style={{ backgroundColor: theme.settings.backgroundColor }}
                  />
                  <span className="min-w-0 flex-1 truncate">{theme.name}</span>
                  {theme.isDefault ? <Star size={12} className="text-accent-400" /> : null}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex min-h-0 flex-1 flex-col bg-[#04060c]">
          <div className="flex items-center gap-2 px-4 py-2 text-[11px] text-content-faint">
            <Palette size={12} />
            Live preview
            {selected?.isDefault ? <span className="badge badge-neutral">Default</span> : null}
            {readOnly ? <span className="badge badge-neutral">Built-in · read-only</span> : null}
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center p-4">
            <div className="w-full max-w-3xl overflow-hidden rounded-xl border border-white/[0.06] shadow-panel">
              <div className="aspect-video w-full">
                <SlideStage slide={previewSlide} />
              </div>
            </div>
          </div>

          {selected ? (
            <div className="flex items-center gap-2 border-t border-white/[0.06] bg-surface-900/70 px-4 py-2">
              <label className="text-[11px] text-content-faint" htmlFor="theme-name">
                Name
              </label>
              <input
                id="theme-name"
                className="input input-sm w-64"
                value={store.name}
                disabled={readOnly}
                onChange={(event) => store.setName(event.target.value)}
              />
              <span className="ml-auto text-[11px] text-content-faint">
                {store.dirty ? 'Unsaved changes' : 'Saved'}
              </span>
              <Button
                size="sm"
                variant="ghost"
                className="text-live-400"
                icon={<Trash2 size={13} />}
                disabled={readOnly}
                onClick={() => setConfirmDelete(true)}
              >
                Delete
              </Button>
            </div>
          ) : null}
        </div>

        <div className="flex w-80 shrink-0 flex-col border-l border-white/[0.06] bg-surface-900">
          <div className="panel-header">
            <p className="text-sm font-semibold">Appearance</p>
            {readOnly ? (
              <span className="text-[10px] text-content-faint">duplicate to edit</span>
            ) : (
              <span className="flex items-center gap-1 text-[10px] text-content-faint">
                <Check size={11} /> editable
              </span>
            )}
          </div>
          <ThemeForm disabled={readOnly} />
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete theme"
        message={`Delete “${selected?.name ?? ''}”?`}
        detail="Slides that were using this theme fall back to the default theme."
        confirmLabel="Delete theme"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          if (selected) await store.remove(selected.id);
          setConfirmDelete(false);
        }}
      />
    </div>
  );
}
