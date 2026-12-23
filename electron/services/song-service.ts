import type { Song, SongInput, SongQuery } from '../../shared/models';
import type { SongRepository } from '../database/repositories/song-repository';
import { AppError } from '../utils/errors';
import { createLogger } from '../utils/logger';

const log = createLogger('songs');

const MAX_TITLE = 200;
const MAX_TEXT = 20_000;

/**
 * Song business rules: validation and CRUD orchestration.
 * The repository only stores data; everything an operator can get wrong is caught here.
 */
export class SongService {
  constructor(private readonly repository: SongRepository) {}

  list(query: SongQuery = {}): Song[] {
    return this.repository.list(query);
  }

  get(id: number): Song {
    const song = this.repository.findById(id);
    if (!song)
      throw new AppError('NOT_FOUND', 'That song no longer exists. It may have been deleted.');
    return song;
  }

  create(input: SongInput): Song {
    const clean = validateSongInput(input);
    const song = this.repository.create(clean);
    log.info(`Created song "${song.title}" (#${song.id})`);
    return song;
  }

  update(id: number, input: Partial<SongInput>): Song {
    const existing = this.get(id);
    const merged = validateSongInput({
      title: input.title ?? existing.title,
      author: input.author ?? existing.author,
      copyright: input.copyright ?? existing.copyright,
      ccliNumber: input.ccliNumber === undefined ? existing.ccliNumber : input.ccliNumber,
      category: input.category ?? existing.category,
      notes: input.notes ?? existing.notes,
      songKey: input.songKey ?? existing.songKey,
      tempo: input.tempo ?? existing.tempo,
      sections: input.sections ?? existing.sections,
      defaultBackground:
        input.defaultBackground === undefined
          ? existing.defaultBackground
          : input.defaultBackground,
      themeId: input.themeId === undefined ? existing.themeId : input.themeId,
    });
    return this.repository.update(id, merged);
  }

  remove(id: number): void {
    this.repository.remove(id);
    log.info(`Deleted song #${id}`);
  }

  duplicate(id: number): Song {
    return this.repository.duplicate(id);
  }

  categories(): string[] {
    return this.repository.categories();
  }

  count(): number {
    return this.repository.count();
  }
}

/** Validate and normalise operator input before it reaches SQLite. */
export function validateSongInput(input: SongInput): SongInput {
  const title = (input.title ?? '').trim();
  if (title.length === 0) {
    throw new AppError('VALIDATION', 'A song needs a title.');
  }
  if (title.length > MAX_TITLE) {
    throw new AppError('VALIDATION', `Song titles cannot be longer than ${MAX_TITLE} characters.`);
  }

  const ccli = (input.ccliNumber ?? '').toString().trim();
  if (ccli.length > 0 && !/^[0-9A-Za-z-]{1,20}$/.test(ccli)) {
    throw new AppError(
      'VALIDATION',
      'The CCLI number may only contain letters, digits and dashes.',
    );
  }

  const sections = (input.sections ?? []).map((section) => {
    if ((section.text ?? '').length > MAX_TEXT) {
      throw new AppError('VALIDATION', 'One of the song sections is too long to save.');
    }
    return {
      id: section.id,
      type: section.type,
      label: (section.label ?? '').trim() || 'Section',
      text: section.text ?? '',
    };
  });

  return {
    title,
    author: (input.author ?? '').trim().slice(0, MAX_TITLE),
    copyright: (input.copyright ?? '').trim().slice(0, MAX_TITLE),
    ccliNumber: ccli.length > 0 ? ccli : null,
    category: (input.category ?? '').trim().slice(0, 60),
    notes: (input.notes ?? '').slice(0, MAX_TEXT),
    songKey: (input.songKey ?? '').trim().slice(0, 20),
    tempo: (input.tempo ?? '').trim().slice(0, 20),
    sections,
    defaultBackground: input.defaultBackground ?? null,
    themeId: input.themeId ?? null,
  };
}
