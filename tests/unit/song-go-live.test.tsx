// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createSection } from '@shared/song';
import { DEFAULT_THEME_SETTINGS } from '@shared/themes';
import type { Song } from '@shared/models';
import { SongEditor } from '@/features/songs/components/SongEditor';
import { useSongStore } from '@/features/songs/store/song-store';
import { EMPTY_LIVE_STATE, useLiveStore } from '@/stores/presentation-store';

const song: Song = {
  id: 7,
  title: 'Unplanned song',
  author: '',
  copyright: '',
  ccliNumber: null,
  category: '',
  notes: '',
  songKey: '',
  tempo: '',
  sections: [{ ...createSection('verse'), text: 'First line' }],
  defaultBackground: null,
  themeId: null,
  isSample: false,
  createdAt: '',
  updatedAt: '',
};

const loadSong = vi.fn(async () => {});

beforeEach(() => {
  // jsdom has no ResizeObserver, which the slide preview uses to fit its text.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  loadSong.mockClear();
  useSongStore.setState({ update: async () => song });
  useLiveStore.setState({ loadSong });
});

afterEach(cleanup);

it('shows a song straight away while something else is on screen', async () => {
  useLiveStore.setState({
    live: { ...EMPTY_LIVE_STATE, isLive: true, sourceType: 'schedule', sourceId: 3 },
  });
  render(<SongEditor song={song} theme={DEFAULT_THEME_SETTINGS} />);
  const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Go Live' });
  expect(button.disabled).toBe(false);
  fireEvent.click(button);
  await waitFor(() => expect(loadSong).toHaveBeenCalledWith(7));
});
