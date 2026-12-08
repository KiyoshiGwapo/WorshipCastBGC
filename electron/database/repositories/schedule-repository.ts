import { randomUUID } from 'node:crypto';
import type {
  Schedule,
  ScheduleInput,
  ScheduleItem,
  ScheduleItemType,
} from '../../../shared/models';
import { AppError } from '../../utils/errors';
import { nowIso, type SqliteDatabase } from '../connection';

interface ScheduleRow {
  id: number;
  title: string;
  service_date: string;
  items_json: string;
  is_sample: number;
  created_at: string;
  updated_at: string;
}

const SELECT_COLUMNS = 'id, title, service_date, items_json, is_sample, created_at, updated_at';

const ITEM_TYPES: ScheduleItemType[] = ['song', 'bible', 'presentation', 'media', 'announcement'];

/** Persistence for service schedules (ordered lists of service items). */
export class ScheduleRepository {
  constructor(private readonly db: SqliteDatabase) {}

  list(): Schedule[] {
    const rows = this.db
      .prepare(
        `SELECT ${SELECT_COLUMNS}
         FROM schedules ORDER BY service_date DESC, title COLLATE NOCASE ASC`,
      )
      .all() as ScheduleRow[];
    return rows.map(rowToSchedule);
  }

  findById(id: number): Schedule | null {
    const row = this.db.prepare(`SELECT ${SELECT_COLUMNS} FROM schedules WHERE id = ?`).get(id) as
      ScheduleRow | undefined;
    return row ? rowToSchedule(row) : null;
  }

  create(input: ScheduleInput, options: { isSample?: boolean } = {}): Schedule {
    const timestamp = nowIso();
    const info = this.db
      .prepare(
        `INSERT INTO schedules (title, service_date, items_json, is_sample, created_at, updated_at)
         VALUES (@title, @serviceDate, @itemsJson, @isSample, @createdAt, @updatedAt)`,
      )
      .run({
        title: input.title.trim(),
        serviceDate: input.serviceDate,
        itemsJson: JSON.stringify(normalizeItems(input.items)),
        isSample: options.isSample ? 1 : 0,
        createdAt: timestamp,
        updatedAt: timestamp,
      });

    const created = this.findById(Number(info.lastInsertRowid));
    if (!created) throw new AppError('DATABASE', 'The service schedule could not be saved.');
    return created;
  }

  update(id: number, input: Partial<ScheduleInput>): Schedule {
    const existing = this.findById(id);
    if (!existing) throw new AppError('NOT_FOUND', 'That service schedule no longer exists.');

    const title = (input.title ?? existing.title).trim();
    if (title.length === 0) {
      throw new AppError('VALIDATION', 'A service schedule needs a title.');
    }

    this.db
      .prepare(
        `UPDATE schedules SET title = @title, service_date = @serviceDate,
         items_json = @itemsJson, updated_at = @updatedAt WHERE id = @id`,
      )
      .run({
        id,
        title,
        serviceDate: input.serviceDate ?? existing.serviceDate,
        itemsJson: JSON.stringify(normalizeItems(input.items ?? existing.items)),
        updatedAt: nowIso(),
      });

    const updated = this.findById(id);
    if (!updated) throw new AppError('DATABASE', 'The service schedule could not be saved.');
    return updated;
  }

  remove(id: number): void {
    const info = this.db.prepare('DELETE FROM schedules WHERE id = ?').run(id);
    if (info.changes === 0) {
      throw new AppError('NOT_FOUND', 'That service schedule no longer exists.');
    }
  }

  duplicate(id: number): Schedule {
    const existing = this.findById(id);
    if (!existing) throw new AppError('NOT_FOUND', 'That service schedule no longer exists.');
    return this.create({
      title: `${existing.title} (copy)`,
      serviceDate: existing.serviceDate,
      items: existing.items.map((item) => ({ ...item, id: createItemId() })),
    });
  }
}

export function createItemId(): string {
  return `item-${randomUUID()}`;
}

function normalizeItems(items: ScheduleItem[] | undefined): ScheduleItem[] {
  if (!Array.isArray(items)) return [];
  return items.map((item) => ({
    id: typeof item.id === 'string' && item.id ? item.id : createItemId(),
    type: ITEM_TYPES.includes(item.type) ? item.type : 'announcement',
    refId: typeof item.refId === 'number' ? item.refId : null,
    title: typeof item.title === 'string' ? item.title : '',
    detail: typeof item.detail === 'string' ? item.detail : '',
    note: typeof item.note === 'string' ? item.note : '',
  }));
}

function rowToSchedule(row: ScheduleRow): Schedule {
  return {
    id: row.id,
    title: row.title,
    serviceDate: row.service_date,
    items: parseItems(row.items_json),
    isSample: row.is_sample === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function parseItems(raw: string): ScheduleItem[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return normalizeItems(parsed as ScheduleItem[]);
  } catch {
    return [];
  }
}
