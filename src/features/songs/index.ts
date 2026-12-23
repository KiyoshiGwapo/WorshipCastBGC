/**
 * Songs module entry point.
 *
 * Public surface: the page component and the store used by other modules
 * (for example the service schedule picks songs).
 */
export { SongsPage } from './SongsPage';
export { useSongStore } from './store/song-store';
export type { SongDraft } from './types/song-draft';
