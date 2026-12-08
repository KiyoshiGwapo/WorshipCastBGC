import type { Theme, ThemeInput, ThemeSettings } from '../../shared/models';
import { BUILT_IN_THEMES, DEFAULT_THEME_SETTINGS } from '../../shared/themes';
import type { ThemeRepository } from '../database/repositories/theme-repository';
import { createLogger } from '../utils/logger';
import type { SettingsService } from './settings-service';

const log = createLogger('themes');

/**
 * Theme business rules: built-in theme installation, default theme resolution and
 * CRUD with validation. Rendering code only ever asks for resolved `ThemeSettings`.
 */
export class ThemeService {
  constructor(
    private readonly repository: ThemeRepository,
    private readonly settings: SettingsService,
  ) {}

  /** Install the original built-in themes on first launch (idempotent). */
  ensureBuiltInThemes(): void {
    if (this.repository.countBuiltIn() > 0) return;
    log.info('Installing built-in themes');
    BUILT_IN_THEMES.forEach((definition, index) => {
      this.repository.create(
        { name: definition.name, settings: definition.settings },
        { isBuiltIn: true, isDefault: index === 0 },
      );
    });
  }

  list(): Theme[] {
    return this.repository.list();
  }

  get(id: number): Theme | null {
    return this.repository.findById(id);
  }

  create(input: ThemeInput): Theme {
    return this.repository.create(input);
  }

  update(id: number, input: Partial<ThemeInput>): Theme {
    return this.repository.update(id, input);
  }

  remove(id: number): void {
    this.repository.remove(id);
    // Keep the saved preference consistent with the deleted theme.
    if (this.settings.get().defaultThemeId === id) {
      const fallback = this.repository.findDefault();
      this.settings.update({ defaultThemeId: fallback ? fallback.id : null });
    }
  }

  duplicate(id: number): Theme {
    return this.repository.duplicate(id);
  }

  setDefault(id: number): Theme[] {
    this.repository.setDefault(id);
    this.settings.update({ defaultThemeId: id });
    return this.repository.list();
  }

  /** The theme that should be applied to new content. */
  getDefaultTheme(): Theme {
    const preferredId = this.settings.get().defaultThemeId;
    const preferred = preferredId ? this.repository.findById(preferredId) : null;
    if (preferred) return preferred;
    const fallback = this.repository.findDefault() ?? this.repository.list()[0];
    if (fallback) return fallback;
    // No themes at all (should not happen after seeding): use in-memory defaults.
    return {
      id: 0,
      name: 'Default',
      settings: { ...DEFAULT_THEME_SETTINGS },
      isDefault: true,
      isBuiltIn: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  /**
   * Resolve the settings to use for a specific piece of content.
   * Song and presentation theme preferences take priority over the app default.
   */
  resolveSettings(themeId?: number | null): ThemeSettings {
    if (typeof themeId === 'number') {
      const theme = this.repository.findById(themeId);
      if (theme) return theme.settings;
    }
    return this.getDefaultTheme().settings;
  }
}
