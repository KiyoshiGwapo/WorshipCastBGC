/**
 * Domain models shared by the Electron main process and the React renderer.
 *
 * This file must stay free of runtime dependencies (types and plain data only) so
 * that it can be imported from both processes and from the preload script.
 */

export type Id = number;

/* -------------------------------------------------------------------------- */
/* Songs                                                                       */
/* -------------------------------------------------------------------------- */

export type SongSectionType = 'intro' | 'verse' | 'chorus' | 'bridge' | 'outro' | 'custom';

export interface SongSection {
  /** Stable id used for drag and drop and undo/redo. */
  id: string;
  type: SongSectionType;
  /** Human readable label, e.g. "Chorus" or "Verse 2". */
  label: string;
  /** Lyrics for this section. One display line per "\n". */
  text: string;
}

export interface Song {
  id: Id;
  title: string;
  author: string;
  copyright: string;
  ccliNumber: string | null;
  category: string;
  notes: string;
  songKey: string;
  tempo: string;
  sections: SongSection[];
  defaultBackground: string | null;
  themeId: Id | null;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SongInput {
  title: string;
  author?: string;
  copyright?: string;
  ccliNumber?: string | null;
  category?: string;
  notes?: string;
  songKey?: string;
  tempo?: string;
  sections?: SongSection[];
  defaultBackground?: string | null;
  themeId?: Id | null;
}

export interface SongQuery {
  search?: string;
  category?: string;
  themeId?: Id | null;
  limit?: number;
  offset?: number;
}

/* -------------------------------------------------------------------------- */
/* Bible                                                                       */
/* -------------------------------------------------------------------------- */

export interface BibleTranslation {
  id: string;
  name: string;
  license: string;
  verseCount: number;
}

export interface BibleBook {
  book: string;
  chapters: number;
  verseCount: number;
}

export interface BibleVerse {
  id: Id;
  translation: string;
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface BiblePassage {
  translation: string;
  book: string;
  chapter: number;
  startVerse: number;
  endVerse: number;
  verses: BibleVerse[];
}

export interface BibleSearchQuery {
  text: string;
  translation?: string;
  book?: string;
  /** Old/New testament scoping used by the search panel. */
  testament?: 'OT' | 'NT';
  limit?: number;
  offset?: number;
}

export interface BibleSearchResult {
  verses: BibleVerse[];
  total: number;
  limit: number;
  offset: number;
}

/* -------------------------------------------------------------------------- */
/* Presentations                                                               */
/* -------------------------------------------------------------------------- */

export type SlideKind = 'lyrics' | 'bible' | 'text' | 'title' | 'image' | 'video';

export type TextAlign = 'left' | 'center' | 'right';
export type VerticalAlign = 'top' | 'middle' | 'bottom';
export type SlideTransition = 'none' | 'fade' | 'slide' | 'zoom';

/** Per-slide overrides applied on top of the active theme. */
export interface SlideStyle {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  color?: string;
  align?: TextAlign;
  verticalAlign?: VerticalAlign;
  outlineWidth?: number;
  outlineColor?: string;
  shadow?: boolean;
  uppercase?: boolean;
  lineHeight?: number;
  backgroundColor?: string;
  backgroundImage?: string | null;
  backgroundVideo?: string | null;
  transition?: SlideTransition;
  transitionDuration?: number;
}

export interface Slide {
  id: string;
  kind: SlideKind;
  /** Operator-facing label, e.g. "Chorus" or "John 3:16". */
  title: string;
  text: string;
  /** Shown under the text on the projector, e.g. "John 3:16 (KJV)". */
  reference: string;
  /** Media reference (relative path inside the managed media library). */
  imagePath: string | null;
  videoPath: string | null;
  style: SlideStyle;
  notes: string;
}

export interface Presentation {
  id: Id;
  title: string;
  description: string;
  slides: Slide[];
  /** True for the sample presentation shipped with the application. */
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PresentationInput {
  title: string;
  description?: string;
  slides?: Slide[];
}

/* -------------------------------------------------------------------------- */
/* Media                                                                       */
/* -------------------------------------------------------------------------- */

export type MediaType = 'image' | 'video';

export interface MediaAsset {
  id: Id;
  name: string;
  /** Path relative to the managed media directory (portable across updates). */
  fileName: string;
  type: MediaType;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  category: string;
  /** True when the file is referenced in the database but missing on disk. */
  missing: boolean;
  createdAt: string;
}

export interface MediaQuery {
  search?: string;
  type?: MediaType;
  category?: string;
}

/* -------------------------------------------------------------------------- */
/* Schedules                                                                   */
/* -------------------------------------------------------------------------- */

export type ScheduleItemType = 'song' | 'bible' | 'presentation' | 'media' | 'announcement';

export interface ScheduleItem {
  id: string;
  type: ScheduleItemType;
  /** Id of the referenced song/presentation/media asset. Null for announcements. */
  refId: Id | null;
  title: string;
  detail: string;
  note: string;
}

export interface Schedule {
  id: Id;
  title: string;
  /** ISO date (YYYY-MM-DD). */
  serviceDate: string;
  items: ScheduleItem[];
  /** True for the sample service shipped with the application. */
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleInput {
  title: string;
  serviceDate: string;
  items?: ScheduleItem[];
}

/* -------------------------------------------------------------------------- */
/* Themes                                                                      */
/* -------------------------------------------------------------------------- */

export interface ThemeSettings {
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  color: string;
  backgroundColor: string;
  align: TextAlign;
  verticalAlign: VerticalAlign;
  outlineWidth: number;
  outlineColor: string;
  shadow: boolean;
  shadowColor: string;
  shadowBlur: number;
  uppercase: boolean;
  lineHeight: number;
  /** Maximum lyric lines per generated slide when splitting songs. */
  maxLinesPerSlide: number;
  backgroundImage: string | null;
  backgroundVideo: string | null;
  transition: SlideTransition;
  transitionDuration: number;
  /** Inner padding as a percentage of the slide height. */
  padding: number;
}

export interface Theme {
  id: Id;
  name: string;
  settings: ThemeSettings;
  isDefault: boolean;
  isBuiltIn: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ThemeInput {
  name: string;
  settings: Partial<ThemeSettings>;
}

/* -------------------------------------------------------------------------- */
/* Stage alerts                                                                */
/* -------------------------------------------------------------------------- */

export interface StageAlert {
  id: Id;
  message: string;
  createdAt: string;
  expiresAt: string | null;
}

/* -------------------------------------------------------------------------- */
/* Live presentation state                                                     */
/* -------------------------------------------------------------------------- */

export type LiveSourceType = 'song' | 'bible' | 'presentation' | 'schedule' | 'media' | 'manual';

/**
 * A fully resolved slide ready to be rendered by the projector, the stage monitor
 * and the remote control. Media paths already contain a `wcmedia://` URL so those
 * surfaces never need filesystem access.
 */
export interface LiveSlide {
  id: string;
  kind: SlideKind;
  label: string;
  text: string;
  reference: string;
  imageUrl: string | null;
  videoUrl: string | null;
  /** Theme settings merged with per-slide overrides. */
  style: ThemeSettings;
}

export interface LiveState {
  isLive: boolean;
  isBlack: boolean;
  isClear: boolean;
  showLogo: boolean;
  slides: LiveSlide[];
  index: number;
  sourceTitle: string;
  sourceType: LiveSourceType;
  sourceId: Id | null;
  stageMessage: string;
  stageNotes: string;
  updatedAt: string;
}

/** Payload used to load a new set of slides into the live output. */
export interface LiveLoadPayload {
  sourceType: LiveSourceType;
  sourceId?: Id | null;
  sourceTitle: string;
  slides: LiveSlide[];
  startIndex?: number;
}

/* -------------------------------------------------------------------------- */
/* Settings, displays, network                                                 */
/* -------------------------------------------------------------------------- */

export interface AppSettings {
  defaultThemeId: Id | null;
  defaultBibleTranslation: string;
  projectorDisplayId: number | null;
  stageDisplayId: number | null;
  networkEnabled: boolean;
  networkPort: number;
  remotePin: string;
  requirePin: boolean;
  operatorNotes: string;
  showReferences: boolean;
  logoPath: string | null;
  autoSave: boolean;
}

export type SettingsKey = keyof AppSettings;

export interface DisplayInfo {
  id: number;
  label: string;
  width: number;
  height: number;
  scaleFactor: number;
  isPrimary: boolean;
  isProjector: boolean;
  bounds: { x: number; y: number; width: number; height: number };
}

export interface ProjectorStatus {
  open: boolean;
  displayId: number | null;
  displayLabel: string | null;
  /** True when the projector is showing on a windowed preview instead of a real display. */
  fallback: boolean;
  fullscreen: boolean;
  error: string | null;
}

export interface AppInfo {
  name: string;
  version: string;
  electron: string;
  chrome: string;
  node: string;
  platform: string;
  dataDirectory: string;
  databasePath: string;
  mediaDirectory: string;
  isPackaged: boolean;
  logPath: string;
}

export interface NetworkStatus {
  enabled: boolean;
  running: boolean;
  port: number;
  addresses: string[];
  stageUrl: string | null;
  remoteUrl: string | null;
  qrCodeDataUrl: string | null;
  connectedClients: number;
  pin: string;
  requirePin: boolean;
  error: string | null;
}

/* -------------------------------------------------------------------------- */
/* Backups                                                                     */
/* -------------------------------------------------------------------------- */

export interface BackupEntry {
  fileName: string;
  path: string;
  sizeBytes: number;
  createdAt: string;
}

export interface BackupResult {
  path: string;
  databaseBytes: number;
  mediaFiles: number;
  verified: boolean;
}
