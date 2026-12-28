import type {
  AppInfo,
  AppSettings,
  BackupEntry,
  BackupExportResult,
  BackupResult,
  BackupStatus,
  BibleBook,
  BiblePassage,
  BibleSearchQuery,
  BibleSearchResult,
  BibleTranslation,
  BibleVerse,
  DisplayInfo,
  LiveLoadPayload,
  LiveState,
  MediaAsset,
  MediaQuery,
  MediaType,
  NetworkStatus,
  Presentation,
  PresentationInput,
  ProjectorStatus,
  Schedule,
  ScheduleItem,
  ScheduleInput,
  Song,
  SongInput,
  SongQuery,
  Theme,
  ThemeInput,
} from './models';

/** Returned by every event subscription so React effects can clean up. */
export type Unsubscribe = () => void;

export interface SongImportResult {
  imported: number;
  skipped: number;
  fileName: string | null;
}

export interface BibleImportResult {
  translation: string;
  verses: number;
  fileName: string | null;
}

export interface BackupValidation {
  valid: boolean;
  message: string;
  databaseBytes: number;
}

export interface ResolvedScheduleItem {
  item: ScheduleItem;
  /** Slides ready to display, generated from the referenced content. */
  payload: LiveLoadPayload | null;
  error: string | null;
}

/**
 * The complete, explicitly exposed surface of the preload bridge.
 * The React app has no other access to Node.js or Electron.
 */
export interface WorshipCastApi {
  app: {
    info(): Promise<AppInfo>;
    displays(): Promise<DisplayInfo[]>;
    logRendererError(message: string, stack?: string): Promise<void>;
    openExternalLink(url: string): Promise<void>;
    openDataFolder(target: 'data' | 'media' | 'logs'): Promise<void>;
  };
  songs: {
    list(query?: SongQuery): Promise<Song[]>;
    get(id: number): Promise<Song | null>;
    create(input: SongInput): Promise<Song>;
    update(id: number, input: Partial<SongInput>): Promise<Song>;
    remove(id: number): Promise<void>;
    duplicate(id: number): Promise<Song>;
    categories(): Promise<string[]>;
    importFile(): Promise<SongImportResult>;
    exportFile(id: number): Promise<string | null>;
    exportAll(): Promise<string | null>;
  };
  bible: {
    translations(): Promise<BibleTranslation[]>;
    books(translation?: string): Promise<BibleBook[]>;
    chapters(book: string, translation?: string): Promise<number[]>;
    verses(book: string, chapter: number, translation?: string): Promise<BibleVerse[]>;
    passage(input: {
      book: string;
      chapter: number;
      startVerse: number;
      endVerse: number;
      translation?: string;
    }): Promise<BiblePassage | null>;
    search(query: BibleSearchQuery): Promise<BibleSearchResult>;
    importDataset(): Promise<BibleImportResult | null>;
    /** Returns the translation that is the default after the removal. */
    removeTranslation(translation: string): Promise<string>;
  };
  presentations: {
    list(): Promise<Presentation[]>;
    get(id: number): Promise<Presentation | null>;
    create(input: PresentationInput): Promise<Presentation>;
    update(id: number, input: Partial<PresentationInput>): Promise<Presentation>;
    remove(id: number): Promise<void>;
    duplicate(id: number): Promise<Presentation>;
    /** Asks for a PowerPoint file. Null when the operator cancels. */
    importPowerPoint(): Promise<Presentation | null>;
  };
  media: {
    list(query?: MediaQuery): Promise<MediaAsset[]>;
    import(): Promise<MediaAsset[]>;
    remove(id: number): Promise<void>;
    update(id: number, input: { name?: string; category?: string }): Promise<MediaAsset>;
    revealInFolder(id: number): Promise<void>;
    rescan(): Promise<MediaAsset[]>;
    /** Helper used by pickers: turns a stored file name into a displayable URL. */
    toUrl(fileName: string, type: MediaType): string;
  };
  schedules: {
    list(): Promise<Schedule[]>;
    get(id: number): Promise<Schedule | null>;
    create(input: ScheduleInput): Promise<Schedule>;
    update(id: number, input: Partial<ScheduleInput>): Promise<Schedule>;
    remove(id: number): Promise<void>;
    duplicate(id: number): Promise<Schedule>;
    resolveItem(item: ScheduleItem): Promise<ResolvedScheduleItem>;
  };
  themes: {
    list(): Promise<Theme[]>;
    get(id: number): Promise<Theme | null>;
    create(input: ThemeInput): Promise<Theme>;
    update(id: number, input: Partial<ThemeInput>): Promise<Theme>;
    remove(id: number): Promise<void>;
    duplicate(id: number): Promise<Theme>;
    setDefault(id: number): Promise<Theme[]>;
  };
  settings: {
    get(): Promise<AppSettings>;
    update(patch: Partial<AppSettings>): Promise<AppSettings>;
    reset(): Promise<AppSettings>;
  };
  backup: {
    create(): Promise<BackupResult>;
    list(): Promise<BackupEntry[]>;
    /** Writes a fresh backup into a folder the operator picks; null when cancelled. */
    exportTo(): Promise<BackupExportResult | null>;
    status(): Promise<BackupStatus>;
    restore(backupPath: string): Promise<void>;
    validate(backupPath: string): Promise<BackupValidation>;
  };
  live: {
    getState(): Promise<LiveState>;
    loadSong(id: number): Promise<LiveState>;
    loadPassage(input: {
      book: string;
      chapter: number;
      startVerse: number;
      endVerse: number;
      translation?: string;
    }): Promise<LiveState>;
    loadPresentation(id: number): Promise<LiveState>;
    loadMedia(id: number): Promise<LiveState>;
    /** Resolve a service item in the main process and take it live. */
    loadScheduleItem(item: ScheduleItem, scheduleId: number): Promise<LiveState>;
    /** Show the item after the operator's current place in the service. */
    nextScheduleItem(): Promise<LiveState>;
    next(): Promise<LiveState>;
    previous(): Promise<LiveState>;
    goTo(index: number): Promise<LiveState>;
    setBlack(enabled: boolean): Promise<LiveState>;
    setClear(enabled: boolean): Promise<LiveState>;
    setLogo(enabled: boolean): Promise<LiveState>;
    stop(): Promise<LiveState>;
    setStageMessage(message: string): Promise<LiveState>;
    setStageNotes(notes: string): Promise<LiveState>;
  };
  projector: {
    status(): Promise<ProjectorStatus>;
    open(): Promise<ProjectorStatus>;
    close(): Promise<ProjectorStatus>;
    toggle(): Promise<ProjectorStatus>;
    setDisplay(displayId: number | null): Promise<ProjectorStatus>;
    openStageWindow(): Promise<void>;
    closeStageWindow(): Promise<void>;
  };
  network: {
    status(): Promise<NetworkStatus>;
    setEnabled(enabled: boolean): Promise<NetworkStatus>;
    setPort(port: number): Promise<NetworkStatus>;
    setPin(pin: string): Promise<NetworkStatus>;
    regeneratePin(): Promise<NetworkStatus>;
    setRequirePin(requirePin: boolean): Promise<NetworkStatus>;
    refresh(): Promise<NetworkStatus>;
  };
  events: {
    onLiveState(listener: (state: LiveState) => void): Unsubscribe;
    onProjectorStatus(listener: (status: ProjectorStatus) => void): Unsubscribe;
    onNetworkStatus(listener: (status: NetworkStatus) => void): Unsubscribe;
    onDisplaysChanged(listener: (displays: DisplayInfo[]) => void): Unsubscribe;
    onMediaLibraryChanged(listener: () => void): Unsubscribe;
    onAppError(listener: (message: string) => void): Unsubscribe;
  };
}

declare global {
  interface Window {
    worshipcast: WorshipCastApi;
  }
}
