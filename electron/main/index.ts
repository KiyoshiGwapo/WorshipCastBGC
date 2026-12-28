import { app, dialog, powerSaveBlocker, screen } from 'electron';
import { APP_NAME } from '../../shared/constants';
import { IPC_EVENTS } from '../../shared/channels';
import { resolveSlideBackground } from '../../shared/backgrounds';
import { initializeDatabase } from '../database';
import { runSeeders } from '../database/seeds';
import { registerIpcHandlers } from '../ipc';
import { NetworkServer } from '../network/server';
import { BackupService } from '../services/backup-service';
import { BibleService } from '../services/bible-service';
import { ImportExportService } from '../services/import-export-service';
import { LiveContentService } from '../services/live-content-service';
import { LiveService } from '../services/live-service';
import { MediaService } from '../services/media-service';
import { convertWithPowerPoint } from '../services/powerpoint-converter';
import { PowerPointImportService } from '../services/powerpoint-import-service';
import { SettingsService } from '../services/settings-service';
import { SongService } from '../services/song-service';
import { ThemeService } from '../services/theme-service';
import type { AppContext, AppPaths } from '../types/context';
import { ensureDir } from '../utils/files';
import { configureLogger, createLogger } from '../utils/logger';
import {
  getBackupDirectory,
  getDataDirectory,
  getDatabasePath,
  getLogFilePath,
  getMediaDirectory,
  bundledAssetPath,
} from '../utils/paths';
import { registerAppLifecycle } from './app-lifecycle';
import { keepDisplayAwake } from './display-awake';
import { DisplayManager } from './display-manager';
import { registerMediaProtocol, registerMediaSchemePrivileges } from './media-protocol';
import { hardenSession } from './security';
import { createShutdown } from './shutdown';
import { WindowManager } from './window-manager';

const log = createLogger('main');

// The product name decides the data folder: %APPDATA%/WorshipCastBGC.
app.setName(APP_NAME);
app.setPath('userData', `${getDataDirectory()}`);
app.setAppUserModelId('org.worshipcast.bgc');

// Privileged schemes must be registered before the app is ready.
registerMediaSchemePrivileges();

let context: AppContext | null = null;

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const window = context?.windows.getOperatorWindow();
    if (window) {
      if (window.isMinimized()) window.restore();
      window.focus();
    }
  });

  void bootstrap().catch((error: unknown) => {
    log.error('Fatal startup error', error);
    dialog.showErrorBox(
      'WorshipCastBGC could not start',
      `The application could not open its local database or data folder.\n\n${describe(error)}\n\n` +
        'Check that %APPDATA%\\WorshipCastBGC is writable, then start the app again.',
    );
    app.exit(1);
  });
}

/** Create every directory the app writes to, before the database is opened. */
function prepareDirectories(): AppPaths {
  const dataDirectory = ensureDir(getDataDirectory());
  const mediaDirectory = ensureDir(getMediaDirectory());
  const backupDirectory = ensureDir(getBackupDirectory());
  const databasePath = getDatabasePath();
  const logPath = getLogFilePath();

  return {
    dataDirectory,
    databasePath,
    mediaDirectory,
    backupDirectory,
    logPath,
    webRoot: bundledAssetPath('remote'),
    bundledBibleDirectory: bundledAssetPath('sample-data', 'bible'),
  };
}

async function bootstrap(): Promise<void> {
  await app.whenReady();

  const paths = prepareDirectories();
  configureLogger({ filePath: paths.logPath });
  hardenSession();
  log.info(`${APP_NAME} ${app.getVersion()} starting (packaged=${app.isPackaged})`);

  // --- Database and services ------------------------------------------------
  const database = initializeDatabase({ filePath: paths.databasePath });

  const settings = new SettingsService(database.settings);
  const themes = new ThemeService(database.themes, settings);
  const songs = new SongService(database.songs);
  const bible = new BibleService(database.bible, settings);
  const media = new MediaService(database.media, paths.mediaDirectory);
  const importExport = new ImportExportService(songs);
  const powerPoint = new PowerPointImportService({
    media,
    presentations: database.presentations,
    convert: convertWithPowerPoint,
  });

  const live = new LiveService({
    getThemeSettings: () => themes.getDefaultTheme().settings,
    mediaUrl: (fileName) => (media.exists(fileName) ? media.url(fileName) : null),
    showReferences: () => settings.get().showReferences,
    stageAlerts: database.stageAlerts,
    getBackground: () =>
      resolveSlideBackground(settings.get().slideBackground, (fileName) =>
        media.exists(fileName) ? media.url(fileName) : null,
      ),
    getLogo: () => {
      const { logoPath } = settings.get();
      return logoPath && media.exists(logoPath) ? media.url(logoPath) : null;
    },
  });

  const liveContent = new LiveContentService({
    songs,
    bible,
    presentations: database.presentations,
    media,
    themes,
    live,
    settings,
  });

  // --- Windows and network --------------------------------------------------
  const displays = new DisplayManager();
  const windows = new WindowManager({
    displays,
    getSettings: () => settings.get(),
    getLiveState: () => live.getState(),
    saveProjectorDisplay: (displayId) => {
      settings.update({ projectorDisplayId: displayId });
    },
    // Without the controls the app would run on as a projector nobody can operate.
    onOperatorClosed: () => app.quit(),
    onSessionEnd: () => database.close(),
  });
  const releaseDisplayAwake = keepDisplayAwake(powerSaveBlocker, (listener) =>
    windows.onProjectorStatusChange(listener),
  );

  const network = new NetworkServer({
    live,
    getSettings: () => settings.get(),
    serverVersion: app.getVersion(),
    webRoot: paths.webRoot,
    onStatusChange: (status) => windows.sendToOperator(IPC_EVENTS.networkStatus, status),
  });

  const backup = new BackupService({
    databasePath: paths.databasePath,
    mediaDirectory: paths.mediaDirectory,
    backupDirectory: paths.backupDirectory,
    getDatabase: () => database.db,
    closeDatabase: () => database.close(),
    settingsRepository: database.settings,
    appVersion: app.getVersion(),
    onRestoreComplete: () => {
      void network.stop().finally(() => {
        app.relaunch();
        app.exit(0);
      });
    },
  });

  const appContext: AppContext = {
    appVersion: app.getVersion(),
    isPackaged: app.isPackaged,
    database,
    services: {
      settings,
      themes,
      songs,
      bible,
      media,
      importExport,
      powerPoint,
      live,
      liveContent,
      backup,
    },
    displays,
    windows,
    network,
    paths,
  };
  context = appContext;

  // --- Protocols and IPC ----------------------------------------------------
  registerMediaProtocol(media);
  registerIpcHandlers(appContext);

  // --- First-launch content -------------------------------------------------
  try {
    runSeeders({
      database,
      songs,
      bible,
      themes,
      bundledBibleDirectory: paths.bundledBibleDirectory,
    });
  } catch (error) {
    log.error('Seeding failed; the app will start with the existing data', error);
  }
  // Seeding is not the operator's work, so it alone must not trigger an automatic backup.
  backup.markDataUnchanged();

  // --- Live state fan-out ---------------------------------------------------
  live.subscribe((state) => {
    windows.broadcastLiveState(state);
    network.broadcastLiveState(state);
  });

  // --- Displays -------------------------------------------------------------
  const handleDisplayChange = debounce(() => {
    log.info('Display configuration changed');
    windows.handleDisplaysChanged();
  }, 600);
  screen.on('display-added', handleDisplayChange);
  screen.on('display-removed', handleDisplayChange);
  screen.on('display-metrics-changed', handleDisplayChange);

  // --- Start the app --------------------------------------------------------
  windows.createOperatorWindow();
  await network.start();
  windows.sendToOperator(IPC_EVENTS.networkStatus, network.status());

  registerAppLifecycle({
    windows,
    shutdown: createShutdown({ releaseDisplayAwake, network, backup, database }),
  });

  app.on('web-contents-created', (_event, contents) => {
    // Anything that tries to load a remote URL is denied; only local content runs.
    contents.on('will-navigate', (event, url) => {
      if (!url.startsWith('http://127.0.0.1') && !url.startsWith('file://')) {
        event.preventDefault();
        log.warn(`Blocked navigation to ${url}`);
      }
    });
  });

  log.info('Startup complete');
}

function debounce(callback: () => void, delayMs: number): () => void {
  let timer: NodeJS.Timeout | null = null;
  return () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      callback();
    }, delayMs);
  };
}

function describe(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}
