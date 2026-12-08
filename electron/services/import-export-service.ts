import fs from 'node:fs';
import type { Song, SongInput, SongSection, SongSectionType } from '../../shared/models';
import { createSectionId, isSectionType, relabelSections } from '../../shared/song';
import { AppError } from '../utils/errors';
import { writeJsonAtomic } from '../utils/files';
import { createLogger } from '../utils/logger';
import type { SongService } from './song-service';
import { validateSongInput } from './song-service';

const log = createLogger('import-export');

export const SONG_EXPORT_TYPE = 'worshipcast.songs';
export const SONG_EXPORT_VERSION = 1;

export interface SongExportFile {
  app: 'WorshipCastBGC';
  type: typeof SONG_EXPORT_TYPE;
  version: number;
  exportedAt: string;
  songs: Array<{
    title: string;
    author: string;
    copyright: string;
    ccliNumber: string | null;
    category: string;
    notes: string;
    songKey: string;
    tempo: string;
    sections: SongSection[];
  }>;
}

export interface SongImportSummary {
  imported: number;
  skipped: number;
  fileName: string;
}

/**
 * Song import/export in a single, documented JSON format.
 *
 * Import also accepts a bare array of songs, and songs that only carry a plain
 * `lyrics` string (splitting it into verse sections), because that is what most
 * exported song databases look like.
 */
export class ImportExportService {
  constructor(private readonly songs: SongService) {}

  exportSongs(filePath: string, songIds?: number[]): number {
    const all = this.songs.list();
    const selected =
      songIds && songIds.length > 0 ? all.filter((song) => songIds.includes(song.id)) : all;
    if (selected.length === 0) {
      throw new AppError('VALIDATION', 'There are no songs to export yet.');
    }

    const payload: SongExportFile = {
      app: 'WorshipCastBGC',
      type: SONG_EXPORT_TYPE,
      version: SONG_EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      songs: selected.map(toExportSong),
    };
    writeJsonAtomic(filePath, payload);
    log.info(`Exported ${selected.length} song(s) to ${filePath}`);
    return selected.length;
  }

  importSongs(filePath: string): SongImportSummary {
    if (!fs.existsSync(filePath)) {
      throw new AppError('IMPORT_INVALID', 'That song file could not be found.');
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (error) {
      log.error('Song import file is not valid JSON', error);
      throw new AppError(
        'IMPORT_INVALID',
        'That file is not valid JSON, so it could not be imported.',
      );
    }

    const inputs = parseSongImport(parsed);
    const fileName = filePath.split(/[\\/]/).pop() ?? 'songs.json';
    if (inputs.length === 0) {
      throw new AppError('IMPORT_INVALID', 'No songs could be read from that file.');
    }

    let imported = 0;
    let skipped = 0;
    for (const input of inputs) {
      try {
        this.songs.create(input);
        imported += 1;
      } catch (error) {
        skipped += 1;
        log.warn(`Skipped a song during import: ${(error as Error).message}`);
      }
    }

    if (imported === 0) {
      throw new AppError(
        'IMPORT_INVALID',
        'None of the songs in that file could be imported. Each song needs at least a title.',
      );
    }
    log.info(`Imported ${imported} song(s) from ${fileName} (${skipped} skipped)`);
    return { imported, skipped, fileName };
  }
}

function toExportSong(song: Song): SongExportFile['songs'][number] {
  return {
    title: song.title,
    author: song.author,
    copyright: song.copyright,
    ccliNumber: song.ccliNumber,
    category: song.category,
    notes: song.notes,
    songKey: song.songKey,
    tempo: song.tempo,
    sections: song.sections,
  };
}

/**
 * Read songs out of any supported JSON shape and normalise them through the same
 * validation used by the editor.
 */
export function parseSongImport(raw: unknown): SongInput[] {
  const entries = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { songs?: unknown[] }).songs)
      ? ((raw as { songs: unknown[] }).songs as unknown[])
      : null;

  if (!entries) {
    throw new AppError(
      'IMPORT_INVALID',
      'That file does not look like a song export. Expected an array of songs or a "songs" list.',
    );
  }

  const results: SongInput[] = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    const title = firstString(record.title, record.name);
    if (!title) continue;

    const sections = extractSections(record);
    try {
      results.push(
        validateSongInput({
          title,
          author: firstString(record.author, record.artist, record.writer),
          copyright: firstString(record.copyright, record.copyrights),
          ccliNumber: firstString(record.ccliNumber, record.ccli, record.ccli_number) || null,
          category: firstString(record.category, record.tags),
          notes: firstString(record.notes, record.comments),
          songKey: firstString(record.songKey, record.key),
          tempo: firstString(record.tempo, record.bpm),
          sections,
        }),
      );
    } catch (error) {
      log.warn(`Song "${title}" was rejected during import: ${(error as Error).message}`);
    }
  }
  return results;
}

function extractSections(record: Record<string, unknown>): SongSection[] {
  // 1. Our own format: a full sections array.
  if (Array.isArray(record.sections)) {
    const sections = (record.sections as unknown[])
      .map((entry) => {
        if (!entry || typeof entry !== 'object') return null;
        const section = entry as Record<string, unknown>;
        const text = firstString(section.text, section.lyrics, section.content);
        const type = isSectionType(section.type) ? (section.type as SongSectionType) : 'verse';
        return {
          id: createSectionId(),
          type,
          label: firstString(section.label) || defaultLabel(type),
          text,
        } satisfies SongSection;
      })
      .filter((section): section is SongSection => section !== null && section.text.length > 0);
    return relabelSections(sections);
  }

  // 2. Slide-based exports: each slide becomes a section.
  if (Array.isArray(record.slides)) {
    const sections = (record.slides as unknown[])
      .map((entry): SongSection | null => {
        const text =
          typeof entry === 'string'
            ? entry
            : entry && typeof entry === 'object'
              ? firstString((entry as Record<string, unknown>).text)
              : '';
        return text ? { id: createSectionId(), type: 'verse', label: 'Verse', text } : null;
      })
      .filter((section): section is SongSection => section !== null);
    return relabelSections(sections);
  }

  // 3. One big lyrics string: blank lines separate verses.
  const lyrics = firstString(record.lyrics, record.text, record.content, record.body);
  if (lyrics) {
    const blocks = lyrics
      .replace(/\r\n/g, '\n')
      .split(/\n\s*\n/)
      .map((block) => block.trim())
      .filter((block) => block.length > 0);
    const sections = blocks.map((block) => ({
      id: createSectionId(),
      type: 'verse' as const,
      label: 'Verse',
      text: block,
    }));
    return relabelSections(sections);
  }

  return [];
}

function defaultLabel(type: SongSectionType): string {
  switch (type) {
    case 'verse':
      return 'Verse';
    case 'chorus':
      return 'Chorus';
    case 'bridge':
      return 'Bridge';
    case 'intro':
      return 'Intro';
    case 'outro':
      return 'Outro';
    default:
      return 'Section';
  }
}

function firstString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim().length > 0) return value.trim();
  }
  return '';
}
