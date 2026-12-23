import { IPC } from '../../../shared/channels';
import type { NetworkStatus } from '../../../shared/models';
import { generateRemotePin } from '../../services/settings-service';
import type { AppContext } from '../../types/context';
import { requirePinSchema, pinSchema, portSchema, toggleSchema } from '../schemas';
import { handleIpc } from '../validate';

/**
 * LAN server control: enable/disable, port, PIN and status.
 * Changing the PIN invalidates every existing device session.
 */
export function registerNetworkHandlers(context: AppContext): void {
  const settings = context.services.settings;

  const restart = async (): Promise<NetworkStatus> => {
    await context.network.restart();
    return context.network.status();
  };

  handleIpc(IPC.network.status, null, () => context.network.status());

  handleIpc(IPC.network.setEnabled, toggleSchema, async ({ enabled }) => {
    settings.update({ networkEnabled: enabled });
    return restart();
  });

  handleIpc(IPC.network.setPort, portSchema, async ({ port }) => {
    settings.update({ networkPort: port });
    return restart();
  });

  handleIpc(IPC.network.setPin, pinSchema, async ({ pin }) => {
    settings.update({ remotePin: pin });
    context.network.getSessionStore().revokeAll();
    return restart();
  });

  handleIpc(IPC.network.setRequirePin, requirePinSchema, async ({ requirePin }) => {
    settings.update({ requirePin });
    return restart();
  });

  handleIpc(IPC.network.regeneratePin, null, async () => {
    settings.update({ remotePin: generateRemotePin() });
    context.network.getSessionStore().revokeAll();
    return restart();
  });

  handleIpc(IPC.network.refresh, null, async () => restart());
}
