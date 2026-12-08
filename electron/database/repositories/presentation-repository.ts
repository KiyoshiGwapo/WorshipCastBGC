import type { Presentation, PresentationInput, Slide } from '../../../shared/models';
import { normalizeSlide } from '../../../shared/slides';
import { AppError } from '../../utils/errors';
import { nowIso, type SqliteDatabase } from '../connection';

interface PresentationRow {
  id: number;
  title: string;
  description: string;
  slides_json: string;
  is_sample: number;
  created_at: string;
  updated_at: string;
}

const SELECT_COLUMNS = 'id, title, description, slides_json, is_sample, created_at, updated_at';

/** Persistence for presentations. Slides are stored as normalised JSON. */
export class PresentationRepository {
  constructor(private readonly db: SqliteDatabase) {}

  list(): Presentation[] {
    const rows = this.db
      .prepare(
        `SELECT ${SELECT_COLUMNS}
         FROM presentations ORDER BY updated_at DESC, title COLLATE NOCASE ASC`,
      )
      .all() as PresentationRow[];
    return rows.map(rowToPresentation);
  }

  findById(id: number): Presentation | null {
    const row = this.db
      .prepare(`SELECT ${SELECT_COLUMNS} FROM presentations WHERE id = ?`)
      .get(id) as PresentationRow | undefined;
    return row ? rowToPresentation(row) : null;
  }

  create(input: PresentationInput, options: { isSample?: boolean } = {}): Presentation {
    const timestamp = nowIso();
    const slides = (input.slides ?? []).map((slide) => normalizeSlide(slide));
    const info = this.db
      .prepare(
        `INSERT INTO presentations (title, description, slides_json, is_sample, created_at, updated_at)
         VALUES (@title, @description, @slidesJson, @isSample, @createdAt, @updatedAt)`,
      )
      .run({
        title: input.title.trim(),
        description: input.description ?? '',
        slidesJson: JSON.stringify(slides),
        isSample: options.isSample ? 1 : 0,
        createdAt: timestamp,
        updatedAt: timestamp,
      });

    const created = this.findById(Number(info.lastInsertRowid));
    if (!created) throw new AppError('DATABASE', 'The presentation could not be saved.');
    return created;
  }

  update(id: number, input: Partial<PresentationInput>): Presentation {
    const existing = this.findById(id);
    if (!existing) throw new AppError('NOT_FOUND', 'That presentation no longer exists.');

    const title = (input.title ?? existing.title).trim();
    if (title.length === 0) {
      throw new AppError('VALIDATION', 'A presentation needs a title.');
    }
    const slides = (input.slides ?? existing.slides).map((slide) => normalizeSlide(slide));

    this.db
      .prepare(
        `UPDATE presentations SET title = @title, description = @description,
         slides_json = @slidesJson, updated_at = @updatedAt WHERE id = @id`,
      )
      .run({
        id,
        title,
        description: input.description ?? existing.description,
        slidesJson: JSON.stringify(slides),
        updatedAt: nowIso(),
      });

    const updated = this.findById(id);
    if (!updated) throw new AppError('DATABASE', 'The presentation could not be saved.');
    return updated;
  }

  remove(id: number): void {
    const info = this.db.prepare('DELETE FROM presentations WHERE id = ?').run(id);
    if (info.changes === 0) {
      throw new AppError('NOT_FOUND', 'That presentation no longer exists.');
    }
  }

  duplicate(id: number): Presentation {
    const existing = this.findById(id);
    if (!existing) throw new AppError('NOT_FOUND', 'That presentation no longer exists.');
    return this.create({
      title: `${existing.title} (copy)`,
      description: existing.description,
      slides: existing.slides.map((slide) => normalizeSlide({ ...slide, id: undefined })),
    });
  }
}

function rowToPresentation(row: PresentationRow): Presentation {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    slides: parseSlides(row.slides_json),
    isSample: row.is_sample === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function parseSlides(raw: string): Slide[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map((entry) => normalizeSlide(entry as Partial<Slide>));
  } catch {
    return [];
  }
}
