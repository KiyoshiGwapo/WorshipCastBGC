import clsx from 'clsx';
import {
  AlertTriangle,
  Film,
  FolderOpen,
  Image as ImageIcon,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MediaAsset } from '@shared/models';
import { MEDIA_CATEGORIES } from '@shared/constants';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { api } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';
import { formatBytes, formatDate } from '@/utils/format';
import { useMediaStore } from './store/media-store';

/** Media library: imported images and background videos. */
export function MediaPage() {
  const assets = useMediaStore((state) => state.assets);
  const search = useMediaStore((state) => state.search);
  const type = useMediaStore((state) => state.type);
  const loading = useMediaStore((state) => state.loading);
  const store = useMediaStore();
  const [selected, setSelected] = useState<MediaAsset | null>(null);

  useEffect(() => {
    void useMediaStore.getState().load();
  }, []);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title="Media"
        subtitle="Images and videos copied into the local media library"
        actions={
          <>
            <Button
              size="sm"
              variant="secondary"
              icon={<RefreshCw size={14} />}
              onClick={() => void store.rescan()}
            >
              Rescan
            </Button>
            <Button
              size="sm"
              variant="primary"
              icon={<Upload size={14} />}
              onClick={() => void store.importFiles()}
            >
              Import files
            </Button>
          </>
        }
      />

      <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-2">
        <SearchInput
          value={search}
          onChange={(value) => store.setSearch(value)}
          placeholder="Search media by name"
          className="w-64"
        />
        <div className="flex gap-1">
          {(
            [
              { value: '', label: 'All' },
              { value: 'image', label: 'Images' },
              { value: 'video', label: 'Videos' },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => store.setType(option.value)}
              className={clsx(
                'rounded-md px-2.5 py-1 text-xs font-medium',
                type === option.value
                  ? 'bg-accent-500 text-surface-950'
                  : 'bg-surface-800 text-content-muted hover:text-content',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="ml-auto text-[11px] text-content-faint">
          {assets.length} file{assets.length === 1 ? '' : 's'}
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {assets.length === 0 && !loading ? (
          <EmptyState
            icon={ImageIcon}
            title="No media yet"
            description="Import PNG, JPG, WEBP images or MP4/WEBM videos to use as slide backgrounds. Files are copied into the app data folder so they keep working offline."
            action={
              <Button
                variant="primary"
                size="sm"
                icon={<Upload size={14} />}
                onClick={() => void store.importFiles()}
              >
                Import media
              </Button>
            }
          />
        ) : (
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {assets.map((asset) => (
              <li key={asset.id}>
                <button
                  type="button"
                  onClick={() => setSelected(asset)}
                  className="group w-full overflow-hidden rounded-xl border border-white/[0.06] bg-surface-850 text-left transition-colors hover:border-white/10"
                >
                  <div className="relative aspect-video w-full bg-black">
                    {asset.missing ? (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-live-400">
                        <AlertTriangle size={20} />
                        <span className="text-[10px]">File missing</span>
                      </div>
                    ) : asset.type === 'image' ? (
                      <img
                        src={api.media.toUrl(asset.fileName, 'image')}
                        alt={asset.name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <video
                        src={api.media.toUrl(asset.fileName, 'video')}
                        className="h-full w-full object-cover"
                        muted
                        preload="metadata"
                      />
                    )}
                    <span className="absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white">
                      {asset.type === 'video' ? <Film size={10} /> : <ImageIcon size={10} />}
                    </span>
                  </div>
                  <div className="p-2">
                    <p className="truncate text-xs font-medium">{asset.name}</p>
                    <p className="truncate text-[10px] text-content-faint">
                      {formatBytes(asset.sizeBytes)}
                      {asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ''}
                      {asset.category ? ` · ${asset.category}` : ''}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <MediaDetailModal asset={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function MediaDetailModal({ asset, onClose }: { asset: MediaAsset | null; onClose: () => void }) {
  const store = useMediaStore();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    setName(asset?.name ?? '');
    setCategory(asset?.category ?? '');
  }, [asset]);

  if (!asset) return null;

  const save = async () => {
    await store.update(asset.id, { name: name.trim() || asset.name, category });
    onClose();
  };

  const reveal = async () => {
    try {
      await api.media.revealInFolder(asset.id);
    } catch (error) {
      toast.error(errorMessage(error, 'The file could not be shown in Explorer.'));
    }
  };

  return (
    <Modal
      open
      title={asset.name}
      onClose={onClose}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button
            variant="danger"
            icon={<Trash2 size={14} />}
            onClick={() => void store.remove(asset.id).then(onClose)}
          >
            Delete
          </Button>
          <Button variant="primary" onClick={() => void save()}>
            Save details
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="overflow-hidden rounded-lg border border-white/[0.06] bg-black">
          <div className="aspect-video w-full">
            {asset.type === 'image' ? (
              <img
                src={api.media.toUrl(asset.fileName, 'image')}
                alt={asset.name}
                className="h-full w-full object-contain"
              />
            ) : (
              <video
                key={asset.fileName}
                src={api.media.toUrl(asset.fileName, 'video')}
                className="h-full w-full object-contain"
                controls
                muted
              />
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="media-name">
              Display name
            </label>
            <input
              id="media-name"
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="media-category">
              Category
            </label>
            <select
              id="media-category"
              className="input"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">Uncategorised</option>
              {MEDIA_CATEGORIES.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-2 rounded-lg border border-white/[0.06] bg-surface-900 p-3 text-[11px]">
          <Info label="Type" value={asset.type} />
          <Info label="Size" value={formatBytes(asset.sizeBytes)} />
          <Info
            label="Dimensions"
            value={
              asset.width && asset.height ? `${asset.width} × ${asset.height}` : 'Not available'
            }
          />
          <Info label="Added" value={formatDate(asset.createdAt)} />
          <Info label="Stored file" value={asset.fileName} />
          <Info label="Status" value={asset.missing ? 'Missing from disk' : 'Available'} />
        </dl>

        <Button
          size="sm"
          variant="secondary"
          icon={<FolderOpen size={13} />}
          onClick={() => void reveal()}
        >
          Show in Explorer
        </Button>
      </div>
    </Modal>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-content-faint">{label}</dt>
      <dd className="truncate text-content" title={value}>
        {value}
      </dd>
    </div>
  );
}
