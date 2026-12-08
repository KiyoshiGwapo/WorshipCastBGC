import { IPC } from '../../../shared/channels';
import type { AppContext } from '../../types/context';
import { displayIdSchema } from '../schemas';
import { handleIpc } from '../validate';

/** Projector output window and in-app stage monitor window control. */
export function registerProjectorHandlers(context: AppContext): void {
  const windows = context.windows;

  handleIpc(IPC.projector.status, null, () => windows.getProjectorStatus());

  handleIpc(IPC.projector.open, null, () => windows.openProjector());

  handleIpc(IPC.projector.close, null, () => windows.closeProjector());

  handleIpc(IPC.projector.toggle, null, () => windows.toggleProjector());

  handleIpc(IPC.projector.setDisplay, displayIdSchema, ({ displayId }) =>
    windows.setProjectorDisplay(displayId),
  );

  handleIpc(IPC.projector.openStageWindow, null, () => {
    windows.openStageWindow();
  });

  handleIpc(IPC.projector.closeStageWindow, null, () => {
    windows.closeStageWindow();
  });
}
