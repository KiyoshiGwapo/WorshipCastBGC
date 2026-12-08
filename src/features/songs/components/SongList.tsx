import clsx from 'clsx';
import { FileUp, Music2, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { SearchInput } from '@/components/common/SearchInput';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { SONG_CATEGORIES } from '@shared/constants';
import { useSongStore } from '../store/song-store';

/** Searchable song library list with category filtering. */
export function SongList() {
  const songs = useSongStore((state) => state.songs);
  const categories = useSongStore((state) => state.categories);
  const category = useSongStore((state) => state.category);
  const selectedId = useSongStore((state) => state.selectedId);
  const loading = useSongStore((state) => state.loading);
  const store = useSongStore();

  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 220);

  useEffect(() => {
    store.setSearch(debouncedQuery);
    // Only react to the debounced query; the store actions are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery]);

  const allCategories = Array.from(new Set([...SONG_CATEGORIES, ...categories])).sort();

  return (
    <div className="flex h-full w-72 shrink-0 flex-col border-r border-surface-700 bg-surface-900">
      <div className="space-y-2 border-b border-surface-700 p-3">
        <div className="flex gap-2">
          <Button
            variant="primary"
            size="sm"
            className="flex-1"
            icon={<Plus size={14} />}
            onClick={() => void store.create()}
          >
            New song
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={<FileUp size={14} />}
            onClick={() => void store.importSongs()}
            title="Import songs from a JSON file"
          >
            Import
          </Button>
        </div>
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search title, author or lyrics"
        />
        <select
          className="input input-sm"
          value={category}
          onChange={(event) => store.setCategory(event.target.value)}
        >
          <option value="">All categories</option>
          {allCategories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
      </div>

      <div className="flex-1 overflow-y-auto">
        {songs.length === 0 && !loading ? (
          <EmptyState
            icon={Music2}
            title="No songs yet"
            description="Create your first song, or import a JSON export from another worship library."
            action={
              <Button variant="primary" size="sm" onClick={() => void store.create()}>
                Create a song
              </Button>
            }
          />
        ) : (
          <ul className="space-y-0.5 p-2">
            {songs.map((song) => (
              <li key={song.id}>
                <button
                  type="button"
                  onClick={() => store.select(song.id)}
                  className={clsx(
                    'w-full rounded-lg px-3 py-2 text-left transition-colors',
                    selectedId === song.id
                      ? 'bg-surface-750 shadow-[inset_2px_0_0_0_theme(colors.accent.500)]'
                      : 'hover:bg-surface-800',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">{song.title}</span>
                    {song.isSample ? <span className="badge badge-neutral">Sample</span> : null}
                  </div>
                  <p className="truncate text-[11px] text-content-faint">
                    {song.author || 'Unknown author'}
                    {song.songKey ? ` · ${song.songKey}` : ''}
                    {song.sections.length > 0 ? ` · ${song.sections.length} sections` : ''}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-surface-700 px-3 py-2 text-[11px] text-content-faint">
        {songs.length} song{songs.length === 1 ? '' : 's'}
      </div>
    </div>
  );
}
