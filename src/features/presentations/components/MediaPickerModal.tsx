import { Film, Image as ImageIcon, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MediaAsset, MediaType } from '@shared/models';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/common/Modal';
import { api } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';
import { formatBytes } from '@/utils/format';

export interface MediaPickerModalProps {
  open: boolean;
  type: MediaType;
  title: string;
  onClose: () => void;
  onSelect: (asset: MediaAsset) => void;
}

/** Pick a managed image or video for a slide background. */
export function MediaPickerModal({ open, type, title, onClose, onSelect }: MediaPickerModalProps) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    void api.media
      .list({ type })
      .then(setAssets)
      .catch((error: unknown) => toast.error(errorMessage(error, 'Media could not be loaded.')))
      .finally(() => setLoading(false));
  }, [open, type]);

  const importFiles = async () => {
    try {
      const imported = await api.media.import();
      if (imported.length > 0) {
        setAssets((current) => [...imported, ...current]);
        toast.success(`Imported ${imported.length} file(s).`);
      }
    } catch (error) {
      toast.error(errorMessage(error, 'Those files could not be imported.'));
    }
  };

  return (
    <Modal open={open} title={title} onClose={onClose} size="lg">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs text-content-muted">
          Files are copied into the WorshipCastBGC media folder, so they keep working offline.
        </p>
        <Button
          size="sm"
          variant="secondary"
          icon={<Upload size={13} />}
          onClick={() => void importFiles()}
        >
          Import
        </Button>
      </div>

      {loading ? (
        <p className="p-6 text-center text-sm text-content-muted">Loading media…</p>
      ) : assets.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-surface-600 p-8 text-center">
          {type === 'video' ? (
            <Film size={22} className="text-content-faint" />
          ) : (
            <ImageIcon size={22} className="text-content-faint" />
          )}
          <p className="text-sm text-content">No {type}s in the media library yet.</p>
          <Button size="sm" variant="primary" onClick={() => void importFiles()}>
            Import {type}s
          </Button>
        </div>
      ) : (
        <div className="grid max-h-[50vh] grid-cols-3 gap-3 overflow-y-auto">
          {assets.map((asset) => (
            <button
              key={asset.id}
              type="button"
              onClick={() => {
                onSelect(asset);
                onClose();
              }}
              className="group overflow-hidden rounded-lg border border-surface-600 bg-surface-900 text-left hover:border-accent-500"
            >
              <div className="aspect-video w-full bg-black">
                {asset.type === 'image' ? (
                  <img
                    src={api.media.toUrl(asset.fileName, 'image')}
                    alt={asset.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <video
                    src={api.media.toUrl(asset.fileName, 'video')}
                    className="h-full w-full object-cover"
                    muted
                    preload="metadata"
                  />
                )}
              </div>
              <div className="p-2">
                <p className="truncate text-xs font-medium">{asset.name}</p>
                <p className="text-[10px] text-content-faint">
                  {formatBytes(asset.sizeBytes)}
                  {asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ''}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
