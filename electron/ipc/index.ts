import type { AppContext } from '../types/context';
import { registerAppHandlers } from './handlers/app';
import { registerBackupHandlers } from './handlers/backup';
import { registerBibleHandlers } from './handlers/bible';
import { registerLiveHandlers } from './handlers/live';
import { registerMediaHandlers } from './handlers/media';
import { registerNetworkHandlers } from './handlers/network';
import { registerPresentationHandlers } from './handlers/presentations';
import { registerProjectorHandlers } from './handlers/projector';
import { registerScheduleHandlers } from './handlers/schedules';
import { registerSettingsHandlers } from './handlers/settings';
import { registerSongHandlers } from './handlers/songs';
import { registerThemeHandlers } from './handlers/themes';

/**
 * Register every IPC handler once, during startup.
 * Adding a module means adding one import and one call here.
 */
export function registerIpcHandlers(context: AppContext): void {
  registerAppHandlers(context);
  registerSongHandlers(context);
  registerBibleHandlers(context);
  registerPresentationHandlers(context);
  registerMediaHandlers(context);
  registerScheduleHandlers(context);
  registerThemeHandlers(context);
  registerSettingsHandlers(context);
  registerBackupHandlers(context);
  registerLiveHandlers(context);
  registerProjectorHandlers(context);
  registerNetworkHandlers(context);
}
