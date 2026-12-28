import { IPC } from '../../../shared/channels';
import type { AppContext } from '../../types/context';
import { settingsPatchSchema } from '../schemas';
import { handleIpc } from '../validate';

/**
 * Application settings IPC.
 *
 * Changing network settings restarts the LAN server, and changing the projector
 * display re-opens the output window on the new monitor. Both are applied
 * immediately so the operator does not have to restart the app mid-setup.
 */
export function registerSettingsHandlers(context: AppContext): void {
  const settings = context.services.settings;

  handleIpc(IPC.settings.get, null, () => settings.get());

  handleIpc(IPC.settings.update, settingsPatchSchema, async (patch) => {
    const before = settings.get();
    const next = settings.update(patch);

    const networkChanged =
      before.networkEnabled !== next.networkEnabled ||
      before.networkPort !== next.networkPort ||
      before.remotePin !== next.remotePin ||
      before.requirePin !== next.requirePin;

    if (networkChanged) {
      await context.network.restart();
    }

    if (before.projectorDisplayId !== next.projectorDisplayId) {
      context.windows.setProjectorDisplay(next.projectorDisplayId);
    }

    if (patch.slideBackground || patch.logoPath !== undefined) context.services.live.refreshLook();

    return next;
  });

  handleIpc(IPC.settings.reset, null, async () => {
    const next = settings.reset();
    await context.network.restart();
    context.windows.setProjectorDisplay(next.projectorDisplayId);
    context.services.live.refreshLook();
    return next;
  });
}
