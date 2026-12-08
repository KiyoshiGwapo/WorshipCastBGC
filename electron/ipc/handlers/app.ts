import { app, shell } from 'electron';
import os from 'node:os';
import type { AppInfo } from '../../../shared/models';
import { APP_NAME } from '../../../shared/constants';
import { IPC } from '../../../shared/channels';
import type { AppContext } from '../../types/context';
import { createLogger } from '../../utils/logger';
import { externalLinkSchema, openFolderSchema, rendererErrorSchema } from '../schemas';
import { handleIpc } from '../validate';

const log = createLogger('ipc:app');

export function registerAppHandlers(context: AppContext): void {
  handleIpc(IPC.app.info, null, (): AppInfo => ({
    name: APP_NAME,
    version: context.appVersion,
    electron: process.versions.electron ?? '',
    chrome: process.versions.chrome ?? '',
    node: process.versions.node ?? '',
    platform: `${os.type()} ${os.release()}`,
    dataDirectory: context.paths.dataDirectory,
    databasePath: context.paths.databasePath,
    mediaDirectory: context.paths.mediaDirectory,
    isPackaged: app.isPackaged,
    logPath: context.paths.logPath,
  }));

  handleIpc(IPC.app.displays, null, () => context.displays.list());

  handleIpc(IPC.app.logRendererError, rendererErrorSchema, (input) => {
    log.error(`Renderer error: ${input.message}`, input.stack);
  });

  handleIpc(IPC.app.openExternalLink, externalLinkSchema, async (input) => {
    const protocol = new URL(input.url).protocol;
    if (protocol !== 'https:' && protocol !== 'http:') {
      throw new Error('Only web links can be opened from the application.');
    }
    await shell.openExternal(input.url);
  });

  handleIpc(IPC.app.openDataFolder, openFolderSchema, async (input) => {
    const folder =
      input.target === 'media'
        ? context.paths.mediaDirectory
        : input.target === 'logs'
          ? context.paths.logPath.replace(/[\\/][^\\/]+$/, '')
          : context.paths.dataDirectory;
    const error = await shell.openPath(folder);
    if (error) {
      log.warn(`Could not open ${folder}: ${error}`);
    }
  });
}
