import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { Unsubscribe, WorshipCastApi } from '../../shared/api';

/**
 * The ONLY bridge between React and Electron.
 *
 * This file deliberately has no runtime imports: with `sandbox: true` a preload
 * script may only require Electron itself. Channel names are therefore repeated
 * here, and `tests/unit/ipc/preload-channels.test.ts` fails the build if this list
 * ever drifts from `shared/channels.ts`.
 */
const CH = {
  appInfo: 'app:info',
  appDisplays: 'app:displays',
  appLogRendererError: 'app:log-renderer-error',
  appOpenExternalLink: 'app:open-external-link',
  appOpenDataFolder: 'app:open-data-folder',

  songsList: 'songs:list',
  songsGet: 'songs:get',
  songsCreate: 'songs:create',
  songsUpdate: 'songs:update',
  songsRemove: 'songs:remove',
  songsDuplicate: 'songs:duplicate',
  songsCategories: 'songs:categories',
  songsImportFile: 'songs:import-file',
  songsExportFile: 'songs:export-file',
  songsExportAll: 'songs:export-all',

  bibleTranslations: 'bible:translations',
  bibleBooks: 'bible:books',
  bibleChapters: 'bible:chapters',
  bibleVerses: 'bible:verses',
  biblePassage: 'bible:passage',
  bibleSearch: 'bible:search',
  bibleImportDataset: 'bible:import-dataset',
  bibleRemoveTranslation: 'bible:remove-translation',

  presentationsList: 'presentations:list',
  presentationsGet: 'presentations:get',
  presentationsCreate: 'presentations:create',
  presentationsUpdate: 'presentations:update',
  presentationsRemove: 'presentations:remove',
  presentationsDuplicate: 'presentations:duplicate',
  presentationsImportPowerPoint: 'presentations:import-powerpoint',

  mediaList: 'media:list',
  mediaImport: 'media:import',
  mediaRemove: 'media:remove',
  mediaUpdate: 'media:update',
  mediaReveal: 'media:reveal-in-folder',
  mediaRescan: 'media:rescan',

  schedulesList: 'schedules:list',
  schedulesGet: 'schedules:get',
  schedulesCreate: 'schedules:create',
  schedulesUpdate: 'schedules:update',
  schedulesRemove: 'schedules:remove',
  schedulesDuplicate: 'schedules:duplicate',
  schedulesResolveItem: 'schedules:resolve-item',

  themesList: 'themes:list',
  themesGet: 'themes:get',
  themesCreate: 'themes:create',
  themesUpdate: 'themes:update',
  themesRemove: 'themes:remove',
  themesDuplicate: 'themes:duplicate',
  themesSetDefault: 'themes:set-default',

  settingsGet: 'settings:get',
  settingsUpdate: 'settings:update',
  settingsReset: 'settings:reset',

  backupCreate: 'backup:create',
  backupList: 'backup:list',
  backupRestore: 'backup:restore',
  backupExportTo: 'backup:export-to',
  backupStatus: 'backup:status',
  backupValidate: 'backup:validate',

  liveGetState: 'live:get-state',
  liveLoadSong: 'live:load-song',
  liveLoadPassage: 'live:load-passage',
  liveLoadPresentation: 'live:load-presentation',
  liveLoadMedia: 'live:load-media',
  liveLoadScheduleItem: 'live:load-schedule-item',
  liveNextScheduleItem: 'live:next-schedule-item',
  liveNext: 'live:next',
  livePrevious: 'live:previous',
  liveGoTo: 'live:go-to',
  liveSetBlack: 'live:set-black',
  liveSetClear: 'live:set-clear',
  liveSetLogo: 'live:set-logo',
  liveStop: 'live:stop',
  liveSetStageMessage: 'live:set-stage-message',
  liveSetStageNotes: 'live:set-stage-notes',

  projectorStatus: 'projector:status',
  projectorOpen: 'projector:open',
  projectorClose: 'projector:close',
  projectorToggle: 'projector:toggle',
  projectorSetDisplay: 'projector:set-display',
  projectorOpenStageWindow: 'projector:open-stage-window',
  projectorCloseStageWindow: 'projector:close-stage-window',

  networkStatus: 'network:status',
  networkSetEnabled: 'network:set-enabled',
  networkSetPort: 'network:set-port',
  networkSetPin: 'network:set-pin',
  networkRegeneratePin: 'network:regenerate-pin',
  networkSetRequirePin: 'network:set-require-pin',
  networkRefresh: 'network:refresh',

  eventLiveState: 'event:live-state',
  eventProjectorStatus: 'event:projector-status',
  eventNetworkStatus: 'event:network-status',
  eventDisplaysChanged: 'event:displays-changed',
  eventMediaLibraryChanged: 'event:media-library-changed',
  eventAppError: 'event:app-error',
} as const;

function invoke<T>(channel: string, payload?: unknown): Promise<T> {
  return ipcRenderer.invoke(channel, payload) as Promise<T>;
}

function subscribe<T>(channel: string, listener: (payload: T) => void): Unsubscribe {
  const handler = (_event: IpcRendererEvent, payload: T) => listener(payload);
  ipcRenderer.on(channel, handler);
  return () => {
    ipcRenderer.removeListener(channel, handler);
  };
}

/**
 * Errors thrown in the main process arrive wrapped as
 * "Error invoking remote method 'x': Error: message". The UI only wants the message.
 */
function cleanError(error: unknown): never {
  const raw = error instanceof Error ? error.message : String(error);
  const cleaned = raw
    .replace(/^Error invoking remote method '[^']+':\s*/, '')
    .replace(/^Error:\s*/, '');
  throw new Error(cleaned);
}

/** Wrap an IPC call so every failure surfaces as a clean, readable Error. */
function call<T>(channel: string, payload?: unknown): Promise<T> {
  return invoke<T>(channel, payload).catch(cleanError);
}

const api: WorshipCastApi = {
  app: {
    info: () => call(CH.appInfo),
    displays: () => call(CH.appDisplays),
    logRendererError: (message, stack) => call(CH.appLogRendererError, { message, stack }),
    openExternalLink: (url) => call(CH.appOpenExternalLink, { url }),
    openDataFolder: (target) => call(CH.appOpenDataFolder, { target }),
  },
  songs: {
    list: (query) => call(CH.songsList, query),
    get: (id) => call(CH.songsGet, id),
    create: (input) => call(CH.songsCreate, input),
    update: (id, input) => call(CH.songsUpdate, { ...input, id }),
    remove: (id) => call(CH.songsRemove, id),
    duplicate: (id) => call(CH.songsDuplicate, id),
    categories: () => call(CH.songsCategories),
    importFile: () => call(CH.songsImportFile),
    exportFile: (id) => call(CH.songsExportFile, id),
    exportAll: () => call(CH.songsExportAll),
  },
  bible: {
    translations: () => call(CH.bibleTranslations),
    books: (translation) => call(CH.bibleBooks, { translation }),
    chapters: (book, translation) => call(CH.bibleChapters, { book, translation }),
    verses: (book, chapter, translation) => call(CH.bibleVerses, { book, chapter, translation }),
    passage: (input) => call(CH.biblePassage, input),
    search: (query) => call(CH.bibleSearch, query),
    importDataset: () => call(CH.bibleImportDataset),
    removeTranslation: (translation) => call(CH.bibleRemoveTranslation, { translation }),
  },
  presentations: {
    list: () => call(CH.presentationsList),
    get: (id) => call(CH.presentationsGet, id),
    create: (input) => call(CH.presentationsCreate, input),
    update: (id, input) => call(CH.presentationsUpdate, { ...input, id }),
    remove: (id) => call(CH.presentationsRemove, id),
    duplicate: (id) => call(CH.presentationsDuplicate, id),
    importPowerPoint: () => call(CH.presentationsImportPowerPoint),
  },
  media: {
    list: (query) => call(CH.mediaList, query),
    import: () => call(CH.mediaImport),
    remove: (id) => call(CH.mediaRemove, id),
    update: (id, input) => call(CH.mediaUpdate, { ...input, id }),
    revealInFolder: (id) => call(CH.mediaReveal, id),
    rescan: () => call(CH.mediaRescan),
    toUrl: (fileName) => `wcmedia://file/${encodeURIComponent(fileName)}`,
  },
  schedules: {
    list: () => call(CH.schedulesList),
    get: (id) => call(CH.schedulesGet, id),
    create: (input) => call(CH.schedulesCreate, input),
    update: (id, input) => call(CH.schedulesUpdate, { ...input, id }),
    remove: (id) => call(CH.schedulesRemove, id),
    duplicate: (id) => call(CH.schedulesDuplicate, id),
    resolveItem: (item) => call(CH.schedulesResolveItem, item),
  },
  themes: {
    list: () => call(CH.themesList),
    get: (id) => call(CH.themesGet, id),
    create: (input) => call(CH.themesCreate, input),
    update: (id, input) => call(CH.themesUpdate, { ...input, id }),
    remove: (id) => call(CH.themesRemove, id),
    duplicate: (id) => call(CH.themesDuplicate, id),
    setDefault: (id) => call(CH.themesSetDefault, id),
  },
  settings: {
    get: () => call(CH.settingsGet),
    update: (patch) => call(CH.settingsUpdate, patch),
    reset: () => call(CH.settingsReset),
  },
  backup: {
    create: () => call(CH.backupCreate),
    list: () => call(CH.backupList),
    exportTo: () => call(CH.backupExportTo),
    status: () => call(CH.backupStatus),
    restore: (backupPath) => call(CH.backupRestore, { backupPath }),
    validate: (backupPath) => call(CH.backupValidate, { backupPath }),
  },
  live: {
    getState: () => call(CH.liveGetState),
    loadSong: (id) => call(CH.liveLoadSong, id),
    loadPassage: (input) => call(CH.liveLoadPassage, input),
    loadPresentation: (id) => call(CH.liveLoadPresentation, id),
    loadMedia: (id) => call(CH.liveLoadMedia, id),
    loadScheduleItem: (item, scheduleId) => call(CH.liveLoadScheduleItem, { item, scheduleId }),
    nextScheduleItem: () => call(CH.liveNextScheduleItem),
    next: () => call(CH.liveNext),
    previous: () => call(CH.livePrevious),
    goTo: (index) => call(CH.liveGoTo, { index }),
    setBlack: (enabled) => call(CH.liveSetBlack, { enabled }),
    setClear: (enabled) => call(CH.liveSetClear, { enabled }),
    setLogo: (enabled) => call(CH.liveSetLogo, { enabled }),
    stop: () => call(CH.liveStop),
    setStageMessage: (message) => call(CH.liveSetStageMessage, { message }),
    setStageNotes: (notes) => call(CH.liveSetStageNotes, { notes }),
  },
  projector: {
    status: () => call(CH.projectorStatus),
    open: () => call(CH.projectorOpen),
    close: () => call(CH.projectorClose),
    toggle: () => call(CH.projectorToggle),
    setDisplay: (displayId) => call(CH.projectorSetDisplay, { displayId }),
    openStageWindow: () => call(CH.projectorOpenStageWindow),
    closeStageWindow: () => call(CH.projectorCloseStageWindow),
  },
  network: {
    status: () => call(CH.networkStatus),
    setEnabled: (enabled) => call(CH.networkSetEnabled, { enabled }),
    setPort: (port) => call(CH.networkSetPort, { port }),
    setPin: (pin) => call(CH.networkSetPin, { pin }),
    regeneratePin: () => call(CH.networkRegeneratePin),
    setRequirePin: (requirePin) => call(CH.networkSetRequirePin, { requirePin }),
    refresh: () => call(CH.networkRefresh),
  },
  events: {
    onLiveState: (listener) => subscribe(CH.eventLiveState, listener),
    onProjectorStatus: (listener) => subscribe(CH.eventProjectorStatus, listener),
    onNetworkStatus: (listener) => subscribe(CH.eventNetworkStatus, listener),
    onDisplaysChanged: (listener) => subscribe(CH.eventDisplaysChanged, listener),
    onMediaLibraryChanged: (listener) => subscribe(CH.eventMediaLibraryChanged, listener),
    onAppError: (listener) => subscribe(CH.eventAppError, listener),
  },
};

contextBridge.exposeInMainWorld('worshipcast', api);
