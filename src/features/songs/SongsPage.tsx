import { Download, FileUp, Music2 } from 'lucide-react';
import { useEffect } from 'react';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { useDefaultTheme } from '@/hooks/useDefaultTheme';
import { api } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';
import { SongEditor } from './components/SongEditor';
import { SongList } from './components/SongList';
import { useSongStore } from './store/song-store';

/** Songs module: library on the left, editor and slide preview on the right. */
export function SongsPage() {
  const songs = useSongStore((state) => state.songs);
  const selectedId = useSongStore((state) => state.selectedId);
  const loading = useSongStore((state) => state.loading);
  const theme = useDefaultTheme();

  useEffect(() => {
    void useSongStore.getState().load();
  }, []);

  const selected = songs.find((song) => song.id === selectedId) ?? null;

  const exportAll = async () => {
    try {
      const path = await api.songs.exportAll();
      if (path) toast.success(`All songs exported to ${path}`);
    } catch (error) {
      toast.error(errorMessage(error, 'Songs could not be exported.'));
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title="Songs"
        subtitle="Lyrics library — create, organise and project worship songs"
        actions={
          <>
            <Button
              size="sm"
              variant="secondary"
              icon={<FileUp size={14} />}
              onClick={() => void useSongStore.getState().importSongs()}
            >
              Import
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={<Download size={14} />}
              onClick={() => void exportAll()}
            >
              Export all
            </Button>
          </>
        }
      />

      <div className="flex min-h-0 flex-1">
        <SongList />
        <div className="flex min-w-0 flex-1 flex-col bg-surface-950">
          {selected ? (
            <SongEditor key={selected.id} song={selected} theme={theme} />
          ) : (
            <div className="flex flex-1 items-center justify-center">
              {loading ? (
                <p className="text-sm text-content-muted">Loading songs…</p>
              ) : (
                <EmptyState
                  icon={Music2}
                  title="Select a song"
                  description="Choose a song from the library, or create a new one to start writing lyrics."
                  action={
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => void useSongStore.getState().create()}
                    >
                      New song
                    </Button>
                  }
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
