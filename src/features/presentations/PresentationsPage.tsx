import { Copy, FileUp, PanelsTopLeft, Plus, Radio, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Presentation } from '@shared/models';
import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { formatDateTime } from '@/utils/format';
import { useLiveStore } from '@/stores/presentation-store';
import { usePresentationStore } from './store/presentation-store';

/** Presentation library. */
export function PresentationsPage() {
  const presentations = usePresentationStore((state) => state.presentations);
  const loading = usePresentationStore((state) => state.listLoading);
  const importing = usePresentationStore((state) => state.importing);
  const store = usePresentationStore();
  const loadPresentationLive = useLiveStore((state) => state.loadPresentation);
  const navigate = useNavigate();
  const [toDelete, setToDelete] = useState<Presentation | null>(null);

  useEffect(() => {
    void usePresentationStore.getState().loadList();
  }, []);

  const create = async () => {
    const created = await store.createPresentation();
    if (created) navigate(`/presentations/${created.id}`);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title="Presentations"
        subtitle="Custom slides, sermon notes, announcements and mixed content"
        actions={
          <>
            <Button
              size="sm"
              icon={<FileUp size={14} />}
              disabled={importing}
              onClick={() => void store.importPowerPoint()}
            >
              {importing ? 'Importing slides…' : 'Import PowerPoint'}
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus size={14} />}
              onClick={() => void create()}
            >
              New presentation
            </Button>
          </>
        }
      />

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {presentations.length === 0 && !loading ? (
          <EmptyState
            icon={PanelsTopLeft}
            title="No presentations yet"
            description="Create slides for announcements, sermon points or welcome screens, or import a PowerPoint file."
            action={
              <Button variant="primary" size="sm" onClick={() => void create()}>
                New presentation
              </Button>
            }
          />
        ) : (
          <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {presentations.map((presentation) => (
              <li key={presentation.id} className="card card-hover p-4">
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => navigate(`/presentations/${presentation.id}`)}
                  >
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-sm font-semibold">{presentation.title}</h3>
                      {presentation.isSample ? (
                        <span className="badge badge-neutral">Sample</span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs text-content-muted">
                      {presentation.description || 'No description'}
                    </p>
                    <p className="mt-2 text-caption text-content-faint">
                      {presentation.slides.length} slide
                      {presentation.slides.length === 1 ? '' : 's'} · updated{' '}
                      {formatDateTime(presentation.updatedAt)}
                    </p>
                  </button>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Button
                      size="sm"
                      variant="live"
                      icon={<Radio size={13} />}
                      onClick={() => void loadPresentationLive(presentation.id)}
                    >
                      Go Live
                    </Button>
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={<Copy size={13} />}
                        onClick={() => void store.duplicatePresentation(presentation.id)}
                        title="Duplicate"
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-live-400"
                        icon={<Trash2 size={13} />}
                        onClick={() => setToDelete(presentation)}
                        title="Delete"
                      />
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete presentation"
        message={`Delete “${toDelete?.title ?? ''}” permanently?`}
        detail="The slides are removed from the local database. Songs and media used by the slides are not affected."
        confirmLabel="Delete presentation"
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (toDelete) await store.deletePresentation(toDelete.id);
          setToDelete(null);
        }}
      />
    </div>
  );
}
