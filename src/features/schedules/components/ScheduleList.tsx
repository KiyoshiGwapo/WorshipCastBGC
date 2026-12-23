import clsx from 'clsx';
import { CalendarDays, Plus } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { formatDate } from '@/utils/format';
import { useScheduleStore } from '../store/schedule-store';

/** Saved service plans. */
export function ScheduleList() {
  const schedules = useScheduleStore((state) => state.schedules);
  const selectedId = useScheduleStore((state) => state.selectedId);
  const store = useScheduleStore();

  return (
    <div className="flex h-full w-52 shrink-0 min-[1400px]:w-72 flex-col border-r border-white/[0.06] bg-surface-900">
      <div className="border-b border-white/[0.06] p-3">
        <Button
          variant="primary"
          size="sm"
          className="w-full"
          icon={<Plus size={14} />}
          onClick={() => void store.createSchedule()}
        >
          New service
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {schedules.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="No services yet"
            description="Plan a Sunday service by adding songs, scripture, presentations and announcements in order."
          />
        ) : (
          <ul className="space-y-0.5 p-2">
            {schedules.map((schedule) => (
              <li key={schedule.id}>
                <button
                  type="button"
                  onClick={() => void store.open(schedule.id)}
                  className={clsx(
                    'w-full rounded-lg px-3 py-2 text-left transition-colors',
                    selectedId === schedule.id
                      ? 'bg-surface-750 shadow-[inset_2px_0_0_0_theme(colors.accent.500)]'
                      : 'hover:bg-surface-800',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">{schedule.title}</span>
                    {schedule.isSample ? <span className="badge badge-neutral">Sample</span> : null}
                  </div>
                  <p className="text-caption text-content-faint">
                    {formatDate(schedule.serviceDate)} · {schedule.items.length} item
                    {schedule.items.length === 1 ? '' : 's'}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
