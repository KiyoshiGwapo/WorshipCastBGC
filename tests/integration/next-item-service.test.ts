import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LiveService } from '../../electron/services/live-service';
import {
  LiveContentService,
  type LiveContentDependencies,
} from '../../electron/services/live-content-service';
import type { Schedule, ScheduleItem } from '../../shared/models';
import { DEFAULT_THEME_SETTINGS } from '../../shared/themes';
import { createTestDatabase, type TestDatabase } from '../helpers/database';

let context: TestDatabase;
let live: LiveService;
let content: LiveContentService;

function announcement(id: string, title = id, detail = `Text of ${id}`): ScheduleItem {
  return { id, type: 'announcement', refId: null, title, detail, note: '' };
}

const broken = (id: string): ScheduleItem => ({
  id,
  type: 'song',
  refId: null,
  title: `Lost song ${id}`,
  detail: '',
  note: '',
});

function makeSchedule(items: ScheduleItem[]): Schedule {
  return context.database.schedules.create({
    title: 'Sunday Service',
    serviceDate: '2026-12-27',
    items,
  });
}

function edit(schedule: Schedule, items: ScheduleItem[]): void {
  const saved = context.database.schedules.update(schedule.id, { items });
  live.refreshServiceSchedule(schedule.id, saved);
}

const show = (schedule: Schedule, index: number) =>
  content.loadScheduleItem(context.database.schedules, schedule.items[index], schedule.id);
const nextItem = () => content.nextScheduleItem(context.database.schedules);
const onScreen = () => live.getState().slides[0]?.text;

beforeEach(() => {
  context = createTestDatabase();
  live = new LiveService({
    getThemeSettings: () => DEFAULT_THEME_SETTINGS,
    mediaUrl: () => null,
    showReferences: () => true,
    stageAlerts: context.database.stageAlerts,
    getBackground: () => null,
  });
  content = new LiveContentService({
    live,
    themes: { resolveSettings: () => DEFAULT_THEME_SETTINGS },
    settings: { get: () => ({ showReferences: true }) },
    media: { exists: () => false },
  } as unknown as LiveContentDependencies);
});

afterEach(() => {
  context.dispose();
});

describe('place in a service', () => {
  it('is empty at first and Next item explains what to do', () => {
    expect(live.getState().service).toBeNull();
    expect(nextItem).toThrow(/from a service/i);
  });

  it('is set when a service item goes live', () => {
    const schedule = makeSchedule([announcement('a'), announcement('b')]);

    const state = show(schedule, 0);

    expect(state.sourceType).toBe('schedule');
    expect(state.service).toEqual({
      scheduleId: schedule.id,
      scheduleTitle: 'Sunday Service',
      itemId: 'a',
      itemIndex: 0,
      itemCount: 2,
      nextItem: { id: 'b', type: 'announcement', title: 'b' },
    });
  });

  it('does not count an unsaved item as the item shown before it', () => {
    const schedule = makeSchedule([announcement('a'), announcement('b')]);
    show(schedule, 0);
    content.loadScheduleItem(context.database.schedules, announcement('new'), schedule.id);
    expect(onScreen()).toContain('Text of new');
    expect(live.getState().service?.itemId).toBe('a');
    expect(live.getState().sourceType).toBe('manual');
  });

  it('stays through other content and End slides, then continues', () => {
    const schedule = makeSchedule([announcement('a'), announcement('b')]);
    show(schedule, 0);

    live.load(content.buildAnnouncementPayload('Unplanned'));
    live.stop();
    expect(live.getState().service?.itemId).toBe('a');

    const state = nextItem();
    expect(state.isLive).toBe(true);
    expect(onScreen()).toBe('Text of b');
    expect(state.service).toMatchObject({ itemId: 'b', itemIndex: 1, nextItem: null });
    expect(nextItem).toThrow(/last item/i);
  });

  it('matches the service as well as the item id', () => {
    const first = makeSchedule([announcement('a'), announcement('b')]);
    const second = makeSchedule([announcement('a'), announcement('c')]);

    show(first, 0);
    expect(show(second, 0).service).toMatchObject({ scheduleId: second.id });
    nextItem();
    expect(onScreen()).toBe('Text of c');
  });
});

describe('a broken next item', () => {
  it('keeps the screen, moves the place and lets the next press continue', () => {
    const schedule = makeSchedule([announcement('a'), broken('x'), announcement('c')]);
    show(schedule, 0);
    const seen = vi.fn();
    live.subscribe(seen);

    expect(nextItem).toThrow(/Lost song x.*Press Next item again/s);

    expect(onScreen()).toBe('Text of a');
    expect(seen).toHaveBeenCalledTimes(1);
    expect(live.getState().service).toMatchObject({ itemId: 'x', itemIndex: 1 });
    // What is on screen is no longer the current service item.
    expect(live.getState().sourceType).toBe('manual');

    nextItem();
    expect(onScreen()).toBe('Text of c');
  });

  it('does not promise another item when the broken one is last', () => {
    const schedule = makeSchedule([announcement('a'), broken('x')]);
    show(schedule, 0);

    expect(nextItem).toThrow(/Lost song x.*last item/s);
  });
});

describe('editing a running service', () => {
  it('keeps the next item, count and title fresh', () => {
    const schedule = makeSchedule([announcement('a'), announcement('b')]);
    show(schedule, 0);

    edit(schedule, [announcement('a'), announcement('n', 'New one'), announcement('b')]);
    expect(live.getState().service).toMatchObject({
      itemCount: 3,
      nextItem: { id: 'n', title: 'New one' },
    });

    edit(schedule, [announcement('b'), announcement('a'), announcement('n')]);
    expect(live.getState().service).toMatchObject({ itemIndex: 1, nextItem: { id: 'n' } });

    live.refreshServiceSchedule(
      schedule.id,
      context.database.schedules.update(schedule.id, { title: 'Easter' }),
    );
    expect(live.getState().service?.scheduleTitle).toBe('Easter');
  });

  it('notifies only when the place really changed', () => {
    const schedule = makeSchedule([announcement('a'), announcement('b')]);
    const other = makeSchedule([announcement('a')]);
    show(schedule, 0);
    const seen = vi.fn();
    live.subscribe(seen);

    edit(schedule, schedule.items);
    edit(other, []);
    live.refreshServiceSchedule(other.id, null);

    expect(seen).not.toHaveBeenCalled();
  });

  it('continues at the same position when the current item is deleted', () => {
    const schedule = makeSchedule([announcement('a'), announcement('b'), announcement('c')]);
    show(schedule, 1);

    edit(schedule, [announcement('a'), announcement('c')]);
    expect(live.getState().service).toMatchObject({ itemIndex: 1, nextItem: { id: 'c' } });

    nextItem();
    expect(onScreen()).toBe('Text of c');
  });

  it('forgets the place when the service is deleted', () => {
    const schedule = makeSchedule([announcement('a'), announcement('b')]);
    show(schedule, 0);

    context.database.schedules.remove(schedule.id);
    live.refreshServiceSchedule(schedule.id, null);

    expect(live.getState().service).toBeNull();
    expect(onScreen()).toBe('Text of a');
  });

  it('reports a service that disappeared without a refresh', () => {
    const schedule = makeSchedule([announcement('a'), announcement('b')]);
    show(schedule, 0);
    context.database.schedules.remove(schedule.id);

    expect(nextItem).toThrow(/deleted/i);
    expect(live.getState().service).toBeNull();
  });
});
