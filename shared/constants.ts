/**
 * Application-wide constants and defaults shared by both processes.
 */

export const APP_NAME = 'WorshipCastBGC';
export const DATABASE_FILE_NAME = 'worshipcast.db';
export const MEDIA_DIR_NAME = 'media';
export const BACKUP_DIR_NAME = 'backups';
export const LOG_DIR_NAME = 'logs';

/** Default port for the local stage monitor / remote control server. */
export const DEFAULT_NETWORK_PORT = 5588;
export const STAGE_ROUTE = '/stage';
export const REMOTE_ROUTE = '/remote';
export const API_ROUTE = '/api';

/** Slide generation limits used when splitting song sections into slides. */
export const MAX_LINES_PER_SLIDE = 4;
export const MAX_CHARS_PER_SLIDE = 220;

/** Hard limit for a single line of lyric text. Longer lines are wrapped. */
export const LINES_PER_VERSE_WRAP = 6;

/** Supported media extensions, mapped to the asset type they produce. */
export const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'] as const;
export const VIDEO_EXTENSIONS = ['.mp4', '.webm', '.ogv', '.m4v', '.mov'] as const;
export const POWERPOINT_EXTENSIONS = ['.pptx', '.ppt', '.ppsx', '.pps'] as const;

export const SONG_CATEGORIES = [
  'Worship',
  'Praise',
  'Hymn',
  'Communion',
  'Christmas',
  'Easter',
  'Youth',
  'Choir',
  'Special',
] as const;

export const MEDIA_CATEGORIES = ['Background', 'Image', 'Video', 'Loop', 'Logo', 'Other'] as const;

/**
 * The fixed PIN of early versions. It is printed in the public repository, so the app
 * never uses it: an installation that still has it gets a random PIN instead.
 */
export const RETIRED_REMOTE_PIN = '4821';

/** Lifetime of a remote/stage session token, in milliseconds. */
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

/** Maximum number of failed PIN attempts before the client is locked out. */
export const MAX_PIN_ATTEMPTS = 8;
export const PIN_LOCKOUT_MS = 60 * 1000;

export const BIBLE_TRANSLATION_KJV = 'KJV';
export const BIBLE_TRANSLATION_WEB = 'WEB';
