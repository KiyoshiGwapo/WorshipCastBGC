/**
 * Every IPC channel in the application, grouped by module.
 *
 * Both the main process handlers and the preload bridge import these constants, so a
 * typo becomes a TypeScript error instead of a silent no-op at runtime.
 */
export const IPC = {
  app: {
    info: 'app:info',
    displays: 'app:displays',
    logRendererError: 'app:log-renderer-error',
    openExternalLink: 'app:open-external-link',
    openDataFolder: 'app:open-data-folder',
  },
  songs: {
    list: 'songs:list',
    get: 'songs:get',
    create: 'songs:create',
    update: 'songs:update',
    remove: 'songs:remove',
    duplicate: 'songs:duplicate',
    categories: 'songs:categories',
    importFile: 'songs:import-file',
    exportFile: 'songs:export-file',
    exportAll: 'songs:export-all',
  },
  bible: {
    translations: 'bible:translations',
    books: 'bible:books',
    chapters: 'bible:chapters',
    verses: 'bible:verses',
    passage: 'bible:passage',
    search: 'bible:search',
    importDataset: 'bible:import-dataset',
    removeTranslation: 'bible:remove-translation',
  },
  presentations: {
    list: 'presentations:list',
    get: 'presentations:get',
    create: 'presentations:create',
    update: 'presentations:update',
    remove: 'presentations:remove',
    duplicate: 'presentations:duplicate',
    importPowerPoint: 'presentations:import-powerpoint',
  },
  media: {
    list: 'media:list',
    import: 'media:import',
    remove: 'media:remove',
    update: 'media:update',
    revealInFolder: 'media:reveal-in-folder',
    rescan: 'media:rescan',
  },
  schedules: {
    list: 'schedules:list',
    get: 'schedules:get',
    create: 'schedules:create',
    update: 'schedules:update',
    remove: 'schedules:remove',
    duplicate: 'schedules:duplicate',
    resolveItem: 'schedules:resolve-item',
  },
  themes: {
    list: 'themes:list',
    get: 'themes:get',
    create: 'themes:create',
    update: 'themes:update',
    remove: 'themes:remove',
    duplicate: 'themes:duplicate',
    setDefault: 'themes:set-default',
  },
  settings: {
    get: 'settings:get',
    update: 'settings:update',
    reset: 'settings:reset',
  },
  backup: {
    create: 'backup:create',
    list: 'backup:list',
    restore: 'backup:restore',
    exportTo: 'backup:export-to',
    status: 'backup:status',
    validate: 'backup:validate',
  },
  live: {
    getState: 'live:get-state',
    loadSong: 'live:load-song',
    loadPassage: 'live:load-passage',
    loadPresentation: 'live:load-presentation',
    loadMedia: 'live:load-media',
    loadScheduleItem: 'live:load-schedule-item',
    nextScheduleItem: 'live:next-schedule-item',
    next: 'live:next',
    previous: 'live:previous',
    goTo: 'live:go-to',
    setBlack: 'live:set-black',
    setClear: 'live:set-clear',
    setLogo: 'live:set-logo',
    stop: 'live:stop',
    setStageMessage: 'live:set-stage-message',
    setStageNotes: 'live:set-stage-notes',
  },
  projector: {
    status: 'projector:status',
    open: 'projector:open',
    close: 'projector:close',
    toggle: 'projector:toggle',
    setDisplay: 'projector:set-display',
    openStageWindow: 'projector:open-stage-window',
    closeStageWindow: 'projector:close-stage-window',
  },
  network: {
    status: 'network:status',
    setEnabled: 'network:set-enabled',
    setPort: 'network:set-port',
    setPin: 'network:set-pin',
    regeneratePin: 'network:regenerate-pin',
    setRequirePin: 'network:set-require-pin',
    refresh: 'network:refresh',
  },
} as const;

/** Channels pushed from the main process to renderer windows. */
export const IPC_EVENTS = {
  liveState: 'event:live-state',
  projectorStatus: 'event:projector-status',
  networkStatus: 'event:network-status',
  displaysChanged: 'event:displays-changed',
  appError: 'event:app-error',
  mediaLibraryChanged: 'event:media-library-changed',
} as const;

export type IpcEventChannel = (typeof IPC_EVENTS)[keyof typeof IPC_EVENTS];
