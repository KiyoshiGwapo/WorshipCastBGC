import { IPC } from '../../../shared/channels';
import type { SongImportResult } from '../../../shared/api';
import type { AppContext } from '../../types/context';
import { pickFile, saveFile } from '../../utils/dialogs';
import { idSchema, songCreateSchema, songQuerySchema, songUpdatePayloadSchema } from '../schemas';
import { handleIpc } from '../validate';

/** Song library IPC: CRUD plus JSON import/export through native dialogs. */
export function registerSongHandlers(context: AppContext): void {
  const songs = context.services.songs;

  handleIpc(IPC.songs.list, songQuerySchema, (query) => songs.list(query ?? undefined));

  handleIpc(IPC.songs.get, idSchema, (id) => context.database.songs.findById(id));

  handleIpc(IPC.songs.create, songCreateSchema, (input) => songs.create(input));

  handleIpc(IPC.songs.update, songUpdatePayloadSchema, ({ id, ...patch }) =>
    songs.update(id, patch),
  );

  handleIpc(IPC.songs.remove, idSchema, (id) => {
    songs.remove(id);
  });

  handleIpc(IPC.songs.duplicate, idSchema, (id) => songs.duplicate(id));

  handleIpc(IPC.songs.categories, null, () => songs.categories());

  handleIpc(IPC.songs.importFile, null, async (): Promise<SongImportResult> => {
    const filePath = await pickFile({
      title: 'Import songs',
      filters: [{ name: 'Song export (JSON)', extensions: ['json'] }],
    });
    if (!filePath) return { imported: 0, skipped: 0, fileName: null };
    const result = context.services.importExport.importSongs(filePath);
    return { imported: result.imported, skipped: result.skipped, fileName: result.fileName };
  });

  handleIpc(IPC.songs.exportFile, idSchema, async (id) => {
    const song = songs.get(id);
    const target = await saveFile({
      title: 'Export song',
      defaultPath: `${sanitizeForFileName(song.title)}.json`,
      filters: [{ name: 'Song export (JSON)', extensions: ['json'] }],
    });
    if (!target) return null;
    context.services.importExport.exportSongs(target, [id]);
    return target;
  });

  handleIpc(IPC.songs.exportAll, null, async () => {
    const target = await saveFile({
      title: 'Export all songs',
      defaultPath: 'worshipcast-songs.json',
      filters: [{ name: 'Song export (JSON)', extensions: ['json'] }],
    });
    if (!target) return null;
    context.services.importExport.exportSongs(target);
    return target;
  });
}

function sanitizeForFileName(value: string): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 80) || 'song';
}
