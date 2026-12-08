import { describe, expect, it } from 'vitest';
import { parseSongImport } from '../../electron/services/import-export-service';

describe('parseSongImport', () => {
  it('reads the native export format', () => {
    const songs = parseSongImport({
      app: 'WorshipCastBGC',
      songs: [
        {
          title: 'Holy Is The Lord',
          author: 'Someone',
          ccliNumber: '12345',
          sections: [
            { type: 'verse', label: 'Verse 1', text: 'line one\nline two' },
            { type: 'chorus', label: 'Chorus', text: 'chorus line' },
          ],
        },
      ],
    });

    expect(songs).toHaveLength(1);
    expect(songs[0].title).toBe('Holy Is The Lord');
    expect(songs[0].author).toBe('Someone');
    expect(songs[0].ccliNumber).toBe('12345');
    expect(songs[0].sections).toHaveLength(2);
    expect(songs[0].sections?.[0].text).toBe('line one\nline two');
  });

  it('reads a plain array of songs', () => {
    const songs = parseSongImport([{ title: 'Simple', lyrics: 'just one line' }]);
    expect(songs).toHaveLength(1);
    expect(songs[0].sections?.[0].text).toBe('just one line');
  });

  it('converts slide-based exports into sections', () => {
    const songs = parseSongImport([{ title: 'Slides', slides: ['first', 'second'] }]);
    expect(songs[0].sections?.map((section) => section.text)).toEqual(['first', 'second']);
  });

  it('skips entries without a title instead of failing the whole file', () => {
    const songs = parseSongImport([{ author: 'No title' }, { title: 'Kept' }]);
    expect(songs).toHaveLength(1);
    expect(songs[0].title).toBe('Kept');
  });

  it('rejects a file that is not a song export', () => {
    expect(() => parseSongImport({ foo: 'bar' })).toThrow(/does not look like a song export/i);
    expect(() => parseSongImport(42)).toThrow(/does not look like a song export/i);
  });
});
