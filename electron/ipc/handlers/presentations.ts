import { IPC } from '../../../shared/channels';
import type { AppContext } from '../../types/context';
import { idSchema, presentationCreateSchema, presentationUpdatePayloadSchema } from '../schemas';
import { handleIpc } from '../validate';

/** Presentation CRUD. Slides are stored as normalised JSON by the repository. */
export function registerPresentationHandlers(context: AppContext): void {
  const presentations = context.database.presentations;

  handleIpc(IPC.presentations.list, null, () => presentations.list());

  handleIpc(IPC.presentations.get, idSchema, (id) => presentations.findById(id));

  handleIpc(IPC.presentations.create, presentationCreateSchema, (input) =>
    presentations.create(input),
  );

  handleIpc(IPC.presentations.update, presentationUpdatePayloadSchema, ({ id, ...patch }) =>
    presentations.update(id, patch),
  );

  handleIpc(IPC.presentations.remove, idSchema, (id) => {
    presentations.remove(id);
  });

  handleIpc(IPC.presentations.duplicate, idSchema, (id) => presentations.duplicate(id));
}
