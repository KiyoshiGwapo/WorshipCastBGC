import { CalendarDays } from 'lucide-react';
import { useEffect } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { ScheduleEditor } from './components/ScheduleEditor';
import { ScheduleList } from './components/ScheduleList';
import { useScheduleStore } from './store/schedule-store';

/** Service planning workspace. */
export function SchedulesPage() {
  const draft = useScheduleStore((state) => state.draft);
  const dirty = useScheduleStore((state) => state.dirty);
  const saving = useScheduleStore((state) => state.saving);

  useEffect(() => {
    void useScheduleStore.getState().loadList();
  }, []);

  // Autosave the service plan after edits settle.
  useEffect(() => {
    if (!draft || !dirty || saving) return;
    const timer = setTimeout(() => {
      void useScheduleStore.getState().save();
    }, 900);
    return () => clearTimeout(timer);
  }, [draft, dirty, saving]);

  return (
    <div className="flex h-full min-h-0">
      <ScheduleList />
      {draft ? (
        <ScheduleEditor schedule={draft} />
      ) : (
        <div className="flex flex-1 items-center justify-center">
          <EmptyState
            icon={CalendarDays}
            title="Select a service"
            description="Choose a service on the left, or create a new one to plan this Sunday's order of worship."
          />
        </div>
      )}
    </div>
  );
}
