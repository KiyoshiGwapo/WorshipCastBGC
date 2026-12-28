import { shell } from 'electron';
import { IPC } from '../../../shared/channels';
import { IPC_EVENTS } from '../../../shared/channels';
import { IMAGE_EXTENSIONS, VIDEO_EXTENSIONS } from '../../../shared/constants';
import type { AppContext } from '../../types/context';
import { pickFiles } from '../../utils/dialogs';
import { idSchema, mediaQuerySchema, mediaUpdatePayloadSchema } from '../schemas';
import { handleIpc } from '../validate';

/** Managed media library IPC. Files are copied into the app data folder on import. */
export function registerMediaHandlers(context: AppContext): void {
  const media = context.services.media;

  handleIpc(IPC.media.list, mediaQuerySchema, (query) => media.list(query ?? undefined));

  handleIpc(IPC.media.import, null, async () => {
    const files = await pickFiles({
      title: 'Import images or videos',
      filters: [
        {
          name: 'Images & videos',
          extensions: [...IMAGE_EXTENSIONS, ...VIDEO_EXTENSIONS].map((extension) =>
            extension.replace('.', ''),
          ),
        },
      ],
    });
    if (!files) return [];
    const imported = media.importFiles(files);
    context.windows.broadcast(IPC_EVENTS.mediaLibraryChanged, null);
    return imported;
  });

  handleIpc(IPC.media.remove, idSchema, (id) => {
    media.remove(id);
    // The deleted file may be the chosen background or logo.
    context.services.live.refreshLook();
    context.windows.broadcast(IPC_EVENTS.mediaLibraryChanged, null);
  });

  handleIpc(IPC.media.update, mediaUpdatePayloadSchema, ({ id, ...patch }) =>
    media.update(id, patch),
  );

  handleIpc(IPC.media.revealInFolder, idSchema, async (id) => {
    const asset = media.get(id);
    shell.showItemInFolder(media.absolutePath(asset.fileName));
  });

  handleIpc(IPC.media.rescan, null, () => {
    const assets = media.rescan();
    context.windows.broadcast(IPC_EVENTS.mediaLibraryChanged, null);
    return assets;
  });
}
