import clsx from 'clsx';
import {
  BookOpen,
  Copy,
  FileText,
  GripVertical,
  Images,
  Music,
  PanelsTopLeft,
  Plus,
  Radio,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { Schedule, ScheduleItem } from '@shared/models';
import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useLiveStore } from '@/stores/presentation-store';
import { isItemOnScreen } from '../is-item-on-screen';
import { useScheduleStore } from '../store/schedule-store';
import { AddItemModal } from './AddItemModal';

const TYPE_META: Record<ScheduleItem['type'], { icon: typeof Music; label: string }> = {
  song: { icon: Music, label: 'Song' },
  bible: { icon: BookOpen, label: 'Scripture' },
  presentation: { icon: PanelsTopLeft, label: 'Presentation' },
  media: { icon: Images, label: 'Media' },
  announcement: { icon: FileText, label: 'Announcement' },
};

export interface ScheduleEditorProps {
  schedule: Schedule;
}

/** Service order editor with drag-and-drop reordering and per-item live trigger. */
export function ScheduleEditor({ schedule }: ScheduleEditorProps) {
  const store = useScheduleStore();
  const live = useLiveStore((state) => state.live);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] bg-surface-900/60 px-4 py-2.5">
        <CalendarDaysHeader schedule={schedule} />
        <div className="ml-auto flex items-center gap-1.5">
          <span className="text-caption text-content-faint">
            {store.saving ? 'Saving…' : store.dirty ? 'Unsaved' : 'Saved'}
          </span>
          <Button
            size="sm"
            variant="ghost"
            icon={<Copy size={13} />}
            onClick={() => void store.duplicate(schedule.id)}
          >
            Duplicate
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-live-400"
            icon={<Trash2 size={13} />}
            onClick={() => setConfirmDelete(true)}
          >
            Delete
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {schedule.items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 p-8 text-center">
            <p className="text-sm font-medium">This service is empty</p>
            <p className="mt-1 text-xs text-content-muted">
              Add songs, scripture readings, presentations and announcements in the order they will
              be used.
            </p>
            <Button
              className="mt-3"
              size="sm"
              variant="primary"
              icon={<Plus size={14} />}
              onClick={() => setAddOpen(true)}
            >
              Add item
            </Button>
          </div>
        ) : (
          <ol className="space-y-2">
            {schedule.items.map((item, index) => {
              const meta = TYPE_META[item.type];
              const Icon = meta.icon;
              const isLive = isItemOnScreen(live, schedule.id, item.id);
              return (
                <li
                  key={item.id}
                  draggable
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (dragIndex !== null) store.moveItem(dragIndex, index);
                    setDragIndex(null);
                  }}
                  className={clsx(
                    'card flex items-start gap-3 p-3',
                    dragIndex === index && 'opacity-50',
                  )}
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-800 text-content-muted">
                    <Icon size={15} />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-caption font-semibold text-content-faint">
                        {index + 1}. {meta.label}
                      </span>
                      {isLive ? <span className="badge badge-live">Live</span> : null}
                      <div className="ml-auto flex shrink-0 items-center gap-1">
                        <Button
                          size="sm"
                          variant="live"
                          icon={<Radio size={12} />}
                          onClick={() => void store.presentItem(item)}
                        >
                          Go Live
                        </Button>
                        <button
                          type="button"
                          className="rounded p-1.5 text-content-faint hover:bg-surface-800 hover:text-content"
                          onClick={() => store.removeItem(item.id)}
                          aria-label="Remove item"
                        >
                          <Trash2 size={13} />
                        </button>
                        <GripVertical size={14} className="cursor-grab text-content-faint" />
                      </div>
                    </div>
                    <input
                      className="input input-sm"
                      value={item.title}
                      onChange={(event) => store.updateItem(item.id, { title: event.target.value })}
                      aria-label={`Item ${index + 1} title`}
                    />
                    {(item.type === 'bible' || item.type === 'announcement') && (
                      <textarea
                        className="input input-sm text-[12px]"
                        rows={item.type === 'announcement' ? 2 : 1}
                        value={item.detail}
                        onChange={(event) =>
                          store.updateItem(item.id, { detail: event.target.value })
                        }
                        placeholder={
                          item.type === 'bible' ? 'Passage reference' : 'Announcement text'
                        }
                        aria-label={`Item ${index + 1} content`}
                      />
                    )}
                    <input
                      className="input input-sm text-caption"
                      value={item.note}
                      onChange={(event) => store.updateItem(item.id, { note: event.target.value })}
                      placeholder="Notes for the operator (optional)"
                      aria-label={`Item ${index + 1} note`}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {schedule.items.length > 0 ? (
          <Button
            className="mt-3 w-full"
            variant="secondary"
            size="sm"
            icon={<Plus size={14} />}
            onClick={() => setAddOpen(true)}
          >
            Add item
          </Button>
        ) : null}
      </div>

      <AddItemModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onAdd={(item) => store.addItem(item)}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete service"
        message={`Delete “${schedule.title}”?`}
        detail="Only the service plan is deleted. Songs, presentations and media used by it are kept."
        confirmLabel="Delete service"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await store.remove(schedule.id);
          setConfirmDelete(false);
        }}
      />

      <p className="border-t border-white/[0.06] px-4 py-1.5 text-caption text-content-faint">
        {schedule.items.length} item{schedule.items.length === 1 ? '' : 's'} · drag rows to reorder
        · changes save automatically
      </p>
    </div>
  );
}

function CalendarDaysHeader({ schedule }: { schedule: Schedule }) {
  const store = useScheduleStore();
  return (
    <>
      <input
        className="input input-sm w-64 min-w-0 font-semibold"
        value={schedule.title}
        onChange={(event) => store.setTitle(event.target.value)}
        aria-label="Service title"
      />
      <input
        type="date"
        className="input input-sm w-40"
        value={schedule.serviceDate}
        onChange={(event) => store.setDate(event.target.value)}
        aria-label="Service date"
      />
    </>
  );
}
