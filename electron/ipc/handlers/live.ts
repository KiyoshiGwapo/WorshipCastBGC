import { IPC } from '../../../shared/channels';
import type { AppContext } from '../../types/context';
import {
  biblePassageSchema,
  idSchema,
  liveScheduleItemSchema,
  slideIndexSchema,
  stageMessageSchema,
  stageNotesSchema,
  toggleSchema,
} from '../schemas';
import { handleIpc } from '../validate';

/**
 * Live presentation control. Every command changes the single LiveService state,
 * which is broadcast to the projector, stage monitor and LAN clients.
 */
export function registerLiveHandlers(context: AppContext): void {
  const live = context.services.live;
  const content = context.services.liveContent;
  const schedules = context.database.schedules;

  handleIpc(IPC.live.getState, null, () => live.getState());

  handleIpc(IPC.live.loadSong, idSchema, (id) => live.load(content.loadSong(id)));

  handleIpc(IPC.live.loadPassage, biblePassageSchema, (input) =>
    live.load(content.loadPassage(input)),
  );

  handleIpc(IPC.live.loadPresentation, idSchema, (id) => live.load(content.loadPresentation(id)));

  handleIpc(IPC.live.loadMedia, idSchema, (id) => live.load(content.loadMedia(id)));

  handleIpc(IPC.live.loadScheduleItem, liveScheduleItemSchema, ({ item, scheduleId }) =>
    content.loadScheduleItem(schedules, item, scheduleId),
  );

  handleIpc(IPC.live.nextScheduleItem, null, () => content.nextScheduleItem(schedules));

  handleIpc(IPC.live.next, null, () => live.next());

  handleIpc(IPC.live.previous, null, () => live.previous());

  handleIpc(IPC.live.goTo, slideIndexSchema, ({ index }) => live.goTo(index));

  handleIpc(IPC.live.setBlack, toggleSchema, ({ enabled }) => live.setBlack(enabled));

  handleIpc(IPC.live.setClear, toggleSchema, ({ enabled }) => live.setClear(enabled));

  handleIpc(IPC.live.setLogo, toggleSchema, ({ enabled }) => live.setLogo(enabled));

  handleIpc(IPC.live.stop, null, () => live.stop());

  handleIpc(IPC.live.setStageMessage, stageMessageSchema, ({ message }) =>
    live.setStageMessage(message),
  );

  handleIpc(IPC.live.setStageNotes, stageNotesSchema, ({ notes }) => live.setStageNotes(notes));
}
