import type { MediaAsset, MediaQuery, MediaType } from '../../../shared/models';
import { AppError } from '../../utils/errors';
import { likePattern, nowIso, type SqliteDatabase } from '../connection';

interface MediaRow {
  id: number;
  name: string;
  file_path: string;
  type: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  category: string;
  created_at: string;
  updated_at: string;
}

export interface MediaAssetRecord {
  name: string;
  fileName: string;
  type: MediaType;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  category: string;
}

/**
 * Persistence for the managed media library.
 *
 * `file_path` stores only the file name inside the managed media folder, so the
 * library keeps working when the app is moved or updated.
 */
export class MediaRepository {
  constructor(private readonly db: SqliteDatabase) {}

  list(query: MediaQuery = {}): MediaAsset[] {
    const clauses: string[] = [];
    const params: Record<string, unknown> = {};

    if (query.search && query.search.trim().length > 0) {
      params.q = likePattern(query.search.trim());
      clauses.push(`(name LIKE @q ESCAPE '\\' OR category LIKE @q ESCAPE '\\')`);
    }
    if (query.type) {
      params.type = query.type;
      clauses.push('type = @type');
    }
    if (query.category && query.category.trim().length > 0) {
      params.category = query.category.trim();
      clauses.push('category = @category COLLATE NOCASE');
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(
        `SELECT id, name, file_path, type, mime_type, size_bytes, width, height,
                category, created_at, updated_at
         FROM media_assets ${where}
         ORDER BY created_at DESC, name COLLATE NOCASE ASC`,
      )
      .all(params) as MediaRow[];
    return rows.map(rowToMedia);
  }

  findById(id: number): MediaAsset | null {
    const row = this.db
      .prepare(
        `SELECT id, name, file_path, type, mime_type, size_bytes, width, height,
                category, created_at, updated_at
         FROM media_assets WHERE id = ?`,
      )
      .get(id) as MediaRow | undefined;
    return row ? rowToMedia(row) : null;
  }

  findByFileName(fileName: string): MediaAsset | null {
    const row = this.db
      .prepare(
        `SELECT id, name, file_path, type, mime_type, size_bytes, width, height,
                category, created_at, updated_at
         FROM media_assets WHERE file_path = ?`,
      )
      .get(fileName) as MediaRow | undefined;
    return row ? rowToMedia(row) : null;
  }

  create(record: MediaAssetRecord): MediaAsset {
    const timestamp = nowIso();
    const info = this.db
      .prepare(
        `INSERT INTO media_assets (
           name, file_path, type, mime_type, size_bytes, width, height, category, created_at, updated_at
         ) VALUES (
           @name, @fileName, @type, @mimeType, @sizeBytes, @width, @height, @category, @createdAt, @updatedAt
         )`,
      )
      .run({ ...record, createdAt: timestamp, updatedAt: timestamp });

    const created = this.findById(Number(info.lastInsertRowid));
    if (!created) throw new AppError('DATABASE', 'The media file could not be saved.');
    return created;
  }

  update(id: number, patch: { name?: string; category?: string }): MediaAsset {
    const existing = this.findById(id);
    if (!existing) throw new AppError('NOT_FOUND', 'That media file is no longer in the library.');
    this.db
      .prepare(
        `UPDATE media_assets SET name = @name, category = @category, updated_at = @updatedAt
         WHERE id = @id`,
      )
      .run({
        id,
        name: (patch.name ?? existing.name).trim() || existing.name,
        category: patch.category ?? existing.category,
        updatedAt: nowIso(),
      });
    const updated = this.findById(id);
    if (!updated) throw new AppError('DATABASE', 'The media file could not be saved.');
    return updated;
  }

  updateMetadata(
    id: number,
    patch: { sizeBytes?: number; width?: number | null; height?: number | null; mimeType?: string },
  ): void {
    const existing = this.findById(id);
    if (!existing) return;
    this.db
      .prepare(
        `UPDATE media_assets SET size_bytes = @sizeBytes, width = @width, height = @height,
         mime_type = @mimeType, updated_at = @updatedAt WHERE id = @id`,
      )
      .run({
        id,
        sizeBytes: patch.sizeBytes ?? existing.sizeBytes,
        width: patch.width === undefined ? existing.width : patch.width,
        height: patch.height === undefined ? existing.height : patch.height,
        mimeType: patch.mimeType ?? existing.mimeType,
        updatedAt: nowIso(),
      });
  }

  remove(id: number): MediaAsset {
    const existing = this.findById(id);
    if (!existing) throw new AppError('NOT_FOUND', 'That media file is no longer in the library.');
    this.db.prepare('DELETE FROM media_assets WHERE id = ?').run(id);
    return existing;
  }

  removeByFileName(fileName: string): void {
    this.db.prepare('DELETE FROM media_assets WHERE file_path = ?').run(fileName);
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS count FROM media_assets').get() as {
      count: number;
    };
    return row.count;
  }
}

function rowToMedia(row: MediaRow): MediaAsset {
  return {
    id: row.id,
    name: row.name,
    fileName: row.file_path,
    type: row.type === 'video' ? 'video' : 'image',
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    width: row.width,
    height: row.height,
    category: row.category,
    // Filled in by MediaService, which knows the managed folder; the database
    // contains no absolute paths.
    missing: false,
    createdAt: row.created_at,
  };
}
