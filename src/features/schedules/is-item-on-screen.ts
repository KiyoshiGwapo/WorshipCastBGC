import type { LiveState } from '@shared/models';

/**
 * True only when this item of this service is what is on screen. Both ids are compared,
 * because a duplicated service can share item ids.
 */
export function isItemOnScreen(live: LiveState, scheduleId: number, itemId: string): boolean {
  return (
    live.isLive &&
    live.sourceType === 'schedule' &&
    live.service?.scheduleId === scheduleId &&
    live.service.itemId === itemId
  );
}
