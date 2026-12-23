import { app, BrowserWindow, dialog } from 'electron';
import { createLogger } from '../utils/logger';
import type { WindowManager } from './window-manager';

const log = createLogger('lifecycle');

export interface LifecycleDependencies {
  windows: WindowManager;
  /** Stop the LAN server and close the database. Called once on quit. */
  shutdown: () => Promise<void>;
}

/**
 * Application lifetime rules.
 *
 * Quitting waits for the database to close cleanly so a service that ends abruptly
 * (Alt+F4, Windows shutdown) cannot leave a half-written SQLite WAL behind.
 */
export function registerAppLifecycle(deps: LifecycleDependencies): void {
  let shuttingDown = false;

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      deps.windows.createOperatorWindow();
    }
  });

  app.on('before-quit', (event) => {
    // Held every time: a second quit request must not cut the backup short.
    // app.exit() below does not raise before-quit again.
    event.preventDefault();
    if (shuttingDown) return;
    shuttingDown = true;
    void deps
      .shutdown()
      .catch((error) => log.error('Error during shutdown', error))
      .finally(() => {
        app.exit(0);
      });
  });

  app.on('render-process-gone', (_event, _contents, details) => {
    log.error(`A renderer process exited unexpectedly (${details.reason})`);
  });

  process.on('uncaughtException', (error) => {
    log.error('Uncaught exception in the main process', error);
    if (app.isReady()) {
      dialog.showErrorBox(
        'WorshipCastBGC encountered a problem',
        `${friendlyError(error)}\n\nTechnical details were written to the log file. ` +
          'Your songs and presentations are stored locally and are not affected.',
      );
    }
  });

  process.on('unhandledRejection', (reason) => {
    log.error('Unhandled promise rejection in the main process', reason);
  });
}

function friendlyError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}
