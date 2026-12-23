import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LiveState, Schedule, ScheduleItem } from '../../shared/models';
import { isItemOnScreen } from '../../src/features/schedules/is-item-on-screen';
import { useScheduleStore } from '../../src/features/schedules/store/schedule-store';
import { EMPTY_LIVE_STATE, useLiveStore } from '../../src/stores/presentation-store';

const item: ScheduleItem = {
  id: 'a',
  type: 'bible',
  refId: null,
  title: 'Reading',
  detail: 'John 3:16',
  note: '',
};

const schedule: Schedule = {
  id: 7,
  title: 'Sunday Service',
  serviceDate: '2026-12-27',
  items: [item],
  isSample: false,
  createdAt: '',
  updatedAt: '',
};

const onAir: LiveState = {
  ...EMPTY_LIVE_STATE,
  isLive: true,
  sourceType: 'schedule',
  service: {
    scheduleId: 7,
    scheduleTitle: 'Sunday Service',
    itemId: 'a',
    itemIndex: 0,
    itemCount: 1,
    nextItem: null,
  },
};

describe('the Live badge on a service item', () => {
  it('shows only for the item that is on screen', () => {
    expect(isItemOnScreen(onAir, 7, 'a')).toBe(true);
    expect(isItemOnScreen(onAir, 8, 'a')).toBe(false);
    expect(isItemOnScreen(onAir, 7, 'b')).toBe(false);
    expect(isItemOnScreen({ ...onAir, isLive: false }, 7, 'a')).toBe(false);
    expect(isItemOnScreen({ ...onAir, sourceType: 'song' }, 7, 'a')).toBe(false);
    expect(isItemOnScreen({ ...onAir, service: null }, 7, 'a')).toBe(false);
  });
});

describe('live store and service planner', () => {
  const calls: string[] = [];
  const update = vi.fn();
  const next = vi.fn();

  beforeEach(() => {
    calls.length = 0;
    update.mockReset().mockImplementation(async () => {
      calls.push('save');
      return schedule;
    });
    next.mockReset();
    vi.stubGlobal('window', {
      worshipcast: {
        schedules: { update, list: async () => [schedule] },
        live: {
          loadScheduleItem: async (_item: ScheduleItem, scheduleId: number) => {
            calls.push(`live ${scheduleId}`);
            return onAir;
          },
          nextScheduleItem: next,
        },
      },
    });
    useScheduleStore.setState({ draft: schedule, selectedId: 7, dirty: true, saving: false });
  });

  it('saves pending edits before going live', async () => {
    await useScheduleStore.getState().presentItem(item);
    expect(calls).toEqual(['save', 'live 7']);
  });

  it('still goes live when saving fails', async () => {
    update.mockRejectedValue(new Error('disk full'));
    await useScheduleStore.getState().presentItem(item);
    expect(calls).toEqual(['live 7']);
  });

  it('keeps edits made while a save was running', async () => {
    update.mockImplementation(async () => {
      useScheduleStore.getState().setTitle('Typed during save');
      return schedule;
    });
    await useScheduleStore.getState().save();
    expect(useScheduleStore.getState().draft?.title).toBe('Typed during save');
    expect(useScheduleStore.getState().dirty).toBe(true);
  });

  it('ignores a second press while Next item is running', async () => {
    let finish: (state: LiveState) => void = () => undefined;
    next.mockImplementation(() => new Promise<LiveState>((resolve) => (finish = resolve)));

    const first = useLiveStore.getState().nextScheduleItem();
    const second = useLiveStore.getState().nextScheduleItem();
    finish(onAir);
    await Promise.all([first, second]);

    expect(next).toHaveBeenCalledTimes(1);
  });
});
