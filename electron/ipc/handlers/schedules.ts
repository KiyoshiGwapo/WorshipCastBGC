import { IPC } from '../../../shared/channels';
import type { AppContext } from '../../types/context';
import {
  idSchema,
  scheduleCreateSchema,
  scheduleItemResolveSchema,
  scheduleUpdatePayloadSchema,
} from '../schemas';
import { handleIpc } from '../validate';

/** Service schedule IPC, including resolving one item into ready-to-present slides. */
export function registerScheduleHandlers(context: AppContext): void {
  const schedules = context.database.schedules;

  handleIpc(IPC.schedules.list, null, () => schedules.list());

  handleIpc(IPC.schedules.get, idSchema, (id) => schedules.findById(id));

  handleIpc(IPC.schedules.create, scheduleCreateSchema, (input) => schedules.create(input));

  handleIpc(IPC.schedules.update, scheduleUpdatePayloadSchema, ({ id, ...patch }) => {
    const saved = schedules.update(id, patch);
    context.services.live.refreshServiceSchedule(id, saved);
    return saved;
  });

  handleIpc(IPC.schedules.remove, idSchema, (id) => {
    schedules.remove(id);
    context.services.live.refreshServiceSchedule(id, null);
  });

  handleIpc(IPC.schedules.duplicate, idSchema, (id) => schedules.duplicate(id));

  handleIpc(IPC.schedules.resolveItem, scheduleItemResolveSchema, (item) =>
    context.services.liveContent.resolveScheduleItem(item),
  );
}
