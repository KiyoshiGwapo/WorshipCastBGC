import type { Theme, ThemeInput, ThemeSettings } from '../../../shared/models';
import { DEFAULT_THEME_SETTINGS, mergeThemeSettings } from '../../../shared/themes';
import { AppError } from '../../utils/errors';
import { nowIso, type SqliteDatabase } from '../connection';

interface ThemeRow {
  id: number;
  name: string;
  settings_json: string;
  is_default: number;
  is_built_in: number;
  created_at: string;
  updated_at: string;
}

/** Persistence for presentation themes. */
export class ThemeRepository {
  constructor(private readonly db: SqliteDatabase) {}

  list(): Theme[] {
    const rows = this.db
      .prepare(
        `SELECT id, name, settings_json, is_default, is_built_in, created_at, updated_at
         FROM themes ORDER BY is_built_in DESC, name COLLATE NOCASE ASC`,
      )
      .all() as ThemeRow[];
    return rows.map(rowToTheme);
  }

  findById(id: number): Theme | null {
    const row = this.db
      .prepare(
        `SELECT id, name, settings_json, is_default, is_built_in, created_at, updated_at
         FROM themes WHERE id = ?`,
      )
      .get(id) as ThemeRow | undefined;
    return row ? rowToTheme(row) : null;
  }

  findDefault(): Theme | null {
    const row = this.db
      .prepare(
        `SELECT id, name, settings_json, is_default, is_built_in, created_at, updated_at
         FROM themes WHERE is_default = 1 ORDER BY id ASC LIMIT 1`,
      )
      .get() as ThemeRow | undefined;
    if (row) return rowToTheme(row);
    const rows = this.db
      .prepare(
        `SELECT id, name, settings_json, is_default, is_built_in, created_at, updated_at
         FROM themes ORDER BY id ASC LIMIT 1`,
      )
      .all() as ThemeRow[];
    return rows.length > 0 ? rowToTheme(rows[0]) : null;
  }

  create(input: ThemeInput, options: { isBuiltIn?: boolean; isDefault?: boolean } = {}): Theme {
    const timestamp = nowIso();
    const settings = mergeThemeSettings(DEFAULT_THEME_SETTINGS, input.settings);
    const info = this.db
      .prepare(
        `INSERT INTO themes (name, settings_json, is_default, is_built_in, created_at, updated_at)
         VALUES (@name, @settingsJson, @isDefault, @isBuiltIn, @createdAt, @updatedAt)`,
      )
      .run({
        name: input.name.trim(),
        settingsJson: JSON.stringify(settings),
        isDefault: options.isDefault ? 1 : 0,
        isBuiltIn: options.isBuiltIn ? 1 : 0,
        createdAt: timestamp,
        updatedAt: timestamp,
      });

    const created = this.findById(Number(info.lastInsertRowid));
    if (!created) throw new AppError('DATABASE', 'The theme could not be saved.');
    return created;
  }

  update(id: number, input: Partial<ThemeInput>): Theme {
    const existing = this.findById(id);
    if (!existing) throw new AppError('NOT_FOUND', 'That theme no longer exists.');

    const name = (input.name ?? existing.name).trim();
    if (name.length === 0) {
      throw new AppError('VALIDATION', 'A theme needs a name.');
    }
    const settings = mergeThemeSettings(existing.settings, input.settings);

    this.db
      .prepare(
        `UPDATE themes SET name = @name, settings_json = @settingsJson, updated_at = @updatedAt
         WHERE id = @id`,
      )
      .run({
        id,
        name,
        settingsJson: JSON.stringify(settings),
        updatedAt: nowIso(),
      });

    const updated = this.findById(id);
    if (!updated) throw new AppError('DATABASE', 'The theme could not be saved.');
    return updated;
  }

  remove(id: number): void {
    const existing = this.findById(id);
    if (!existing) throw new AppError('NOT_FOUND', 'That theme no longer exists.');
    if (existing.isBuiltIn) {
      throw new AppError('VALIDATION', 'Built-in themes cannot be deleted. Duplicate it instead.');
    }
    this.db.transaction(() => {
      this.db.prepare('DELETE FROM themes WHERE id = ?').run(id);
      if (existing.isDefault) {
        const fallback = this.db
          .prepare('SELECT id FROM themes ORDER BY is_built_in DESC, id ASC LIMIT 1')
          .get() as { id: number } | undefined;
        if (fallback) {
          this.db.prepare('UPDATE themes SET is_default = 1 WHERE id = ?').run(fallback.id);
        }
      }
    })();
  }

  duplicate(id: number): Theme {
    const existing = this.findById(id);
    if (!existing) throw new AppError('NOT_FOUND', 'That theme no longer exists.');
    return this.create({ name: `${existing.name} (copy)`, settings: existing.settings });
  }

  setDefault(id: number): void {
    const theme = this.findById(id);
    if (!theme) throw new AppError('NOT_FOUND', 'That theme no longer exists.');
    this.db.transaction(() => {
      this.db.prepare('UPDATE themes SET is_default = 0 WHERE is_default = 1').run();
      this.db
        .prepare('UPDATE themes SET is_default = 1, updated_at = ? WHERE id = ?')
        .run(nowIso(), id);
    })();
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS count FROM themes').get() as { count: number };
    return row.count;
  }

  countBuiltIn(): number {
    const row = this.db
      .prepare('SELECT COUNT(*) AS count FROM themes WHERE is_built_in = 1')
      .get() as {
      count: number;
    };
    return row.count;
  }
}

function rowToTheme(row: ThemeRow): Theme {
  return {
    id: row.id,
    name: row.name,
    settings: parseSettings(row.settings_json),
    isDefault: row.is_default === 1,
    isBuiltIn: row.is_built_in === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function parseSettings(raw: string): ThemeSettings {
  try {
    const parsed = JSON.parse(raw) as Partial<ThemeSettings>;
    return mergeThemeSettings(DEFAULT_THEME_SETTINGS, parsed);
  } catch {
    return { ...DEFAULT_THEME_SETTINGS };
  }
}
