import { Copy, Download, GripVertical, Plus, Redo2, Save, Trash2, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Song, SongSection, ThemeSettings } from '@shared/models';
import { moveItem } from '@shared/slides';
import { SONG_CATEGORIES } from '@shared/constants';
import { SONG_SECTION_TYPES } from '@shared/song';
import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { toast } from '@/stores/app-store';
import { useLiveStore } from '@/stores/presentation-store';
import { SongPreview } from './SongPreview';
import {
  addSection,
  draftSignature,
  draftToInput,
  moveSection,
  removeSection,
  songToDraft,
  type SongDraft,
} from '../types/song-draft';
import { useSongStore } from '../store/song-store';

export interface SongEditorProps {
  song: Song;
  theme: ThemeSettings;
}

/**
 * Song editor: metadata, ordered lyric sections (drag and drop), undo/redo and an
 * autosaving draft. Saving happens automatically; the toolbar shows its state.
 */
export function SongEditor({ song, theme }: SongEditorProps) {
  const updateSong = useSongStore((state) => state.update);
  const duplicateSong = useSongStore((state) => state.duplicate);
  const removeSong = useSongStore((state) => state.remove);
  const exportSong = useSongStore((state) => state.exportSong);
  const loadSongLive = useLiveStore((state) => state.loadSong);
  const live = useLiveStore((state) => state.live);

  const [draft, setDraft] = useState<SongDraft>(() => songToDraft(song));
  const [status, setStatus] = useState<'saved' | 'unsaved' | 'saving'>('saved');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const savedSignature = useRef(draftSignature(songToDraft(song)));
  const history = useRef<{ past: SongDraft[]; future: SongDraft[] }>({ past: [], future: [] });
  const songId = song.id;

  // Load a different song into the editor.
  useEffect(() => {
    const next = songToDraft(song);
    setDraft(next);
    savedSignature.current = draftSignature(next);
    history.current = { past: [], future: [] };
    setStatus('saved');
    // Only when switching songs, not on every keystroke-triggered store update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songId]);

  const commit = useCallback((next: SongDraft, recordHistory = true) => {
    setDraft((previous) => {
      if (recordHistory) {
        history.current.past.push(previous);
        history.current.future = [];
        if (history.current.past.length > 100) history.current.past.shift();
      }
      return next;
    });
    setStatus('unsaved');
  }, []);

  const patch = useCallback(
    (changes: Partial<SongDraft>) => {
      commit({ ...draft, ...changes });
    },
    [commit, draft],
  );

  // Autosave (debounced) once the draft differs from what the database holds.
  useEffect(() => {
    if (status === 'saved') return;
    const timer = setTimeout(async () => {
      setStatus('saving');
      const saved = await updateSong(songId, draftToInput(draft));
      if (saved) {
        savedSignature.current = draftSignature(draft);
        setStatus('saved');
      } else {
        setStatus('unsaved');
      }
    }, 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, status, songId]);

  const saveNow = async () => {
    setStatus('saving');
    const saved = await updateSong(songId, draftToInput(draft));
    if (saved) {
      savedSignature.current = draftSignature(draft);
      setStatus('saved');
      toast.success('Song saved.');
    } else {
      setStatus('unsaved');
    }
  };

  const undo = useCallback(() => {
    const previous = history.current.past.pop();
    if (!previous) return;
    history.current.future.push(draft);
    setDraft(previous);
    setStatus('unsaved');
  }, [draft]);

  const redo = useCallback(() => {
    const next = history.current.future.pop();
    if (!next) return;
    history.current.past.push(draft);
    setDraft(next);
    setStatus('unsaved');
  }, [draft]);

  // Ctrl+Z / Ctrl+Y while the editor is focused and no field is being edited.
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLElement &&
        (['INPUT', 'TEXTAREA'].includes(target.tagName) || target.isContentEditable);
      if (typing) return;
      if (event.key.toLowerCase() === 'z') {
        event.preventDefault();
        undo();
      } else if (event.key.toLowerCase() === 'y') {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [redo, undo]);

  const goLive = async () => {
    await saveNow();
    await loadSongLive(songId);
  };

  const previewDraft = useMemo(() => draft, [draft]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            icon={<Save size={14} />}
            onClick={() => void saveNow()}
            disabled={status === 'saved'}
          >
            {status === 'saving' ? 'Saving…' : 'Save'}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={<Undo2 size={14} />}
            onClick={undo}
            title="Undo (Ctrl+Z)"
          >
            Undo
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={<Redo2 size={14} />}
            onClick={redo}
            title="Redo (Ctrl+Y)"
          >
            Redo
          </Button>
          <span className="text-[11px] text-content-faint">
            {status === 'saved'
              ? 'All changes saved'
              : status === 'saving'
                ? 'Saving…'
                : 'Unsaved changes'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            icon={<Copy size={14} />}
            onClick={() => void duplicateSong(songId)}
          >
            Duplicate
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={<Download size={14} />}
            onClick={() => void exportSong(songId)}
          >
            Export
          </Button>
          <Button
            size="sm"
            variant="danger"
            icon={<Trash2 size={14} />}
            onClick={() => setConfirmDelete(true)}
          >
            Delete
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto grid max-w-3xl grid-cols-1 gap-4 p-4">
          <div className="min-w-0">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="label" htmlFor="song-title">
                  Title
                </label>
                <input
                  id="song-title"
                  className="input text-base font-semibold"
                  value={draft.title}
                  onChange={(event) => patch({ title: event.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor="song-author">
                  Author
                </label>
                <input
                  id="song-author"
                  className="input"
                  value={draft.author}
                  onChange={(event) => patch({ author: event.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor="song-category">
                  Category
                </label>
                <select
                  id="song-category"
                  className="input"
                  value={draft.category}
                  onChange={(event) => patch({ category: event.target.value })}
                >
                  <option value="">No category</option>
                  {Array.from(new Set([...SONG_CATEGORIES, draft.category].filter(Boolean))).map(
                    (category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ),
                  )}
                </select>
              </div>
              <div className="col-span-2">
                <label className="label" htmlFor="song-copyright">
                  Copyright
                </label>
                <input
                  id="song-copyright"
                  className="input"
                  value={draft.copyright}
                  onChange={(event) => patch({ copyright: event.target.value })}
                />
              </div>
              <div className="col-span-2 grid grid-cols-3 gap-2">
                <div>
                  <label className="label" htmlFor="song-ccli">
                    CCLI
                  </label>
                  <input
                    id="song-ccli"
                    className="input"
                    value={draft.ccliNumber}
                    onChange={(event) => patch({ ccliNumber: event.target.value })}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="song-key">
                    Key
                  </label>
                  <input
                    id="song-key"
                    className="input"
                    value={draft.songKey}
                    onChange={(event) => patch({ songKey: event.target.value })}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="song-tempo">
                    Tempo
                  </label>
                  <input
                    id="song-tempo"
                    className="input"
                    value={draft.tempo}
                    onChange={(event) => patch({ tempo: event.target.value })}
                  />
                </div>
              </div>
              <div className="col-span-2">
                <label className="label" htmlFor="song-notes">
                  Notes (not projected)
                </label>
                <textarea
                  id="song-notes"
                  className="input"
                  rows={2}
                  value={draft.notes}
                  onChange={(event) => patch({ notes: event.target.value })}
                />
              </div>
            </div>

            {song.isSample ? (
              <p className="mt-3 rounded-lg border border-accent-500/30 bg-accent-500/5 px-3 py-2 text-[11px] text-accent-300">
                This is sample content shipped with WorshipCastBGC. Edit or delete it freely.
              </p>
            ) : null}
          </div>

          <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-surface-850">
            <SongPreview
              draft={previewDraft}
              theme={theme}
              onGoLive={() => void goLive()}
              goLiveDisabled={live.isLive && live.sourceId !== songId}
            />
          </div>

          <div className="min-w-0 space-y-2 pb-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Lyric sections</h2>
              <div className="flex flex-wrap gap-1.5">
                {SONG_SECTION_TYPES.map((option) => (
                  <Button
                    key={option.type}
                    size="sm"
                    variant="ghost"
                    onClick={() => commit(addSection(draft, option.type))}
                  >
                    <Plus size={12} /> {option.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="mt-2 space-y-2">
              {draft.sections.map((section, index) => (
                <SectionCard
                  key={section.id}
                  section={section}
                  index={index}
                  total={draft.sections.length}
                  dragging={dragIndex === index}
                  onChange={(changes) => {
                    const sections = draft.sections.map((entry, i) =>
                      i === index ? { ...entry, ...changes } : entry,
                    );
                    commit({ ...draft, sections });
                  }}
                  onRemove={() => commit(removeSection(draft, index))}
                  onMove={(direction) => commit(moveSection(draft, index, index + direction))}
                  onDragStart={() => setDragIndex(index)}
                  onDrop={() => {
                    if (dragIndex === null) return;
                    commit({
                      ...draft,
                      sections: moveItem(draft.sections, dragIndex, index),
                    });
                    setDragIndex(null);
                  }}
                />
              ))}
              {draft.sections.length === 0 ? (
                <p className="rounded-lg border border-dashed border-white/10 p-6 text-center text-xs text-content-muted">
                  Add a section above to start writing lyrics.
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete song"
        message={`Delete “${song.title}” permanently?`}
        detail="This removes the song and all of its sections from the local database. Create a backup first if you are unsure."
        confirmLabel="Delete song"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await removeSong(songId);
          setConfirmDelete(false);
        }}
      />
    </div>
  );
}

interface SectionCardProps {
  section: SongSection;
  index: number;
  total: number;
  dragging: boolean;
  onChange: (changes: Partial<SongSection>) => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
  onDragStart: () => void;
  onDrop: () => void;
}

function SectionCard({
  section,
  index,
  total,
  dragging,
  onChange,
  onRemove,
  onMove,
  onDragStart,
  onDrop,
}: SectionCardProps) {
  return (
    <div
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        onDragStart();
      }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        onDrop();
      }}
      className={`rounded-lg border border-white/[0.06] bg-surface-850 p-2.5 transition-opacity ${
        dragging ? 'opacity-50' : ''
      }`}
    >
      <div className="flex items-center gap-2">
        <GripVertical size={15} className="cursor-grab text-content-faint" />
        <select
          className="input input-sm w-28"
          value={section.type}
          onChange={(event) => onChange({ type: event.target.value as SongSection['type'] })}
          aria-label="Section type"
        >
          {SONG_SECTION_TYPES.map((option) => (
            <option key={option.type} value={option.type}>
              {option.label}
            </option>
          ))}
        </select>
        <input
          className="input input-sm flex-1"
          value={section.label}
          onChange={(event) => onChange({ label: event.target.value })}
          aria-label="Section label"
        />
        <div className="flex items-center gap-0.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            title="Move up"
          >
            ↑
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            title="Move down"
          >
            ↓
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onRemove}
            title="Remove section"
            className="text-live-400"
          >
            <Trash2 size={13} />
          </Button>
        </div>
      </div>
      <textarea
        className="input mt-2 font-mono text-[13px] leading-relaxed"
        rows={Math.min(10, Math.max(3, section.text.split('\n').length))}
        value={section.text}
        placeholder="One line of lyrics per row. A blank line starts a new slide."
        onChange={(event) => onChange({ text: event.target.value })}
      />
    </div>
  );
}
