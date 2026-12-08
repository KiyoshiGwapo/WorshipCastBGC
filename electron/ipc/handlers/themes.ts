import { IPC } from '../../../shared/channels';
import type { AppContext } from '../../types/context';
import { idSchema, themeCreateSchema, themeUpdatePayloadSchema } from '../schemas';
import { handleIpc } from '../validate';

/** Presentation theme IPC. Built-in themes are read-only except for duplication. */
export function registerThemeHandlers(context: AppContext): void {
  const themes = context.services.themes;

  handleIpc(IPC.themes.list, null, () => themes.list());

  handleIpc(IPC.themes.get, idSchema, (id) => themes.get(id));

  handleIpc(IPC.themes.create, themeCreateSchema, (input) => themes.create(input));

  handleIpc(IPC.themes.update, themeUpdatePayloadSchema, ({ id, ...patch }) =>
    themes.update(id, patch),
  );

  handleIpc(IPC.themes.remove, idSchema, (id) => {
    themes.remove(id);
  });

  handleIpc(IPC.themes.duplicate, idSchema, (id) => themes.duplicate(id));

  handleIpc(IPC.themes.setDefault, idSchema, (id) => themes.setDefault(id));
}
