import { BookOpen, FileText, Images, Music, PanelsTopLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MediaAsset, Presentation, ScheduleItem, Song } from '@shared/models';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/common/Modal';
import { api } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';

type ItemType = ScheduleItem['type'];

const TABS: Array<{ type: ItemType; label: string; icon: typeof Music }> = [
  { type: 'song', label: 'Song', icon: Music },
  { type: 'bible', label: 'Bible', icon: BookOpen },
  { type: 'presentation', label: 'Presentation', icon: PanelsTopLeft },
  { type: 'media', label: 'Media', icon: Images },
  { type: 'announcement', label: 'Announcement', icon: FileText },
];

export interface AddItemModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (item: Omit<ScheduleItem, 'id'>) => void;
}

/** Adds songs, passages, presentations, media or announcements to a service plan. */
export function AddItemModal({ open, onClose, onAdd }: AddItemModalProps) {
  const [tab, setTab] = useState<ItemType>('song');
  const [songs, setSongs] = useState<Song[]>([]);
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [reference, setReference] = useState('John 3:16');
  const [checkingPassage, setCheckingPassage] = useState(false);
  const [announcementTitle, setAnnouncementTitle] = useState('Welcome');
  const [announcementText, setAnnouncementText] = useState('');

  useEffect(() => {
    if (!open) return;
    void Promise.all([api.songs.list(), api.presentations.list(), api.media.list()])
      .then(([songList, presentationList, mediaList]) => {
        setSongs(songList);
        setPresentations(presentationList);
        setMedia(mediaList);
      })
      .catch((error: unknown) => toast.error(errorMessage(error, 'Content could not be loaded.')));
  }, [open]);

  const add = (item: Omit<ScheduleItem, 'id'>) => {
    onAdd(item);
    onClose();
  };

  /**
   * Check the passage before it goes into the plan. A reference that cannot be
   * read fails now, while the operator can fix it, instead of during the service.
   */
  const addPassage = async () => {
    const text = reference.trim();
    if (!text) {
      toast.error('Type a passage reference first, for example John 3:16.');
      return;
    }
    const item = { type: 'bible', refId: null, title: text, detail: text, note: '' } as const;
    setCheckingPassage(true);
    try {
      const resolved = await api.schedules.resolveItem({ ...item, id: 'new-item' });
      if (resolved.error) {
        toast.error(resolved.error);
        return;
      }
      add(item);
    } catch (error) {
      toast.error(errorMessage(error, 'That passage could not be checked.'));
    } finally {
      setCheckingPassage(false);
    }
  };

  return (
    <Modal open={open} title="Add to service" onClose={onClose} size="lg">
      <div className="mb-3 flex gap-1">
        {TABS.map(({ type, label, icon: Icon }) => (
          <button
            key={type}
            type="button"
            onClick={() => setTab(type)}
            className={
              tab === type
                ? 'flex items-center gap-1.5 rounded-md bg-accent-500 px-2.5 py-1.5 text-xs font-semibold text-surface-950'
                : 'flex items-center gap-1.5 rounded-md bg-surface-800 px-2.5 py-1.5 text-xs text-content-muted hover:text-content'
            }
          >
            <Icon size={13} /> {label}
          </button>
        ))}
      </div>

      {tab === 'song' ? (
        <PickerList
          empty="No songs yet — create one in the Songs module."
          items={songs.map((song) => ({
            key: song.id,
            title: song.title,
            subtitle: `${song.author || 'Unknown author'} · ${song.sections.length} sections`,
            onPick: () =>
              add({
                type: 'song',
                refId: song.id,
                title: song.title,
                detail: song.author,
                note: '',
              }),
          }))}
        />
      ) : null}

      {tab === 'presentation' ? (
        <PickerList
          empty="No presentations yet."
          items={presentations.map((presentation) => ({
            key: presentation.id,
            title: presentation.title,
            subtitle: `${presentation.slides.length} slides`,
            onPick: () =>
              add({
                type: 'presentation',
                refId: presentation.id,
                title: presentation.title,
                detail: '',
                note: '',
              }),
          }))}
        />
      ) : null}

      {tab === 'media' ? (
        <PickerList
          empty="No media imported yet."
          items={media.map((asset) => ({
            key: asset.id,
            title: asset.name,
            subtitle: `${asset.type} · ${asset.width ?? '?'}×${asset.height ?? '?'}`,
            onPick: () =>
              add({
                type: 'media',
                refId: asset.id,
                title: asset.name,
                detail: asset.type,
                note: '',
              }),
          }))}
        />
      ) : null}

      {tab === 'bible' ? (
        <div className="space-y-3">
          <div>
            <label className="label" htmlFor="schedule-reference">
              Passage reference
            </label>
            <input
              id="schedule-reference"
              className="input"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              placeholder="e.g. John 3:16-18 or Psalm 23"
            />
            <p className="mt-1 text-[11px] text-content-faint">
              Use the default translation from Settings. The reference is checked against the local
              Bible before it is added.
            </p>
          </div>
          <Button variant="primary" onClick={() => void addPassage()} disabled={checkingPassage}>
            {checkingPassage ? 'Checking…' : 'Add passage'}
          </Button>
        </div>
      ) : null}

      {tab === 'announcement' ? (
        <div className="space-y-3">
          <div>
            <label className="label" htmlFor="announcement-title">
              Title
            </label>
            <input
              id="announcement-title"
              className="input"
              value={announcementTitle}
              onChange={(event) => setAnnouncementTitle(event.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="announcement-text">
              Text to display
            </label>
            <textarea
              id="announcement-text"
              className="input"
              rows={4}
              value={announcementText}
              onChange={(event) => setAnnouncementText(event.target.value)}
              placeholder="Announcements appear as projector slides."
            />
          </div>
          <Button
            variant="primary"
            onClick={() =>
              add({
                type: 'announcement',
                refId: null,
                title: announcementTitle || 'Announcement',
                detail: announcementText,
                note: '',
              })
            }
          >
            Add announcement
          </Button>
        </div>
      ) : null}
    </Modal>
  );
}

interface PickerListProps {
  items: Array<{ key: number; title: string; subtitle: string; onPick: () => void }>;
  empty: string;
}

function PickerList({ items, empty }: PickerListProps) {
  if (items.length === 0) {
    return <p className="p-6 text-center text-sm text-content-muted">{empty}</p>;
  }
  return (
    <ul className="max-h-[45vh] space-y-1 overflow-y-auto">
      {items.map((item) => (
        <li key={item.key}>
          <button
            type="button"
            onClick={item.onPick}
            className="w-full rounded-lg px-3 py-2 text-left hover:bg-surface-800"
          >
            <p className="text-sm font-medium">{item.title}</p>
            <p className="text-[11px] text-content-faint">{item.subtitle}</p>
          </button>
        </li>
      ))}
    </ul>
  );
}
