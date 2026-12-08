import type { ThemeSettings } from './models';

/**
 * Default theme settings. Every theme in the database is a complete set of these
 * values, which keeps rendering predictable everywhere (projector, stage, remote).
 */
export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  fontFamily: 'Inter',
  fontSize: 64,
  fontWeight: 600,
  color: '#ffffff',
  backgroundColor: '#050810',
  align: 'center',
  verticalAlign: 'middle',
  outlineWidth: 2,
  outlineColor: '#000000',
  shadow: true,
  shadowColor: '#000000',
  shadowBlur: 18,
  uppercase: false,
  lineHeight: 1.25,
  maxLinesPerSlide: 4,
  backgroundImage: null,
  backgroundVideo: null,
  transition: 'fade',
  transitionDuration: 400,
  padding: 6,
};

export interface BuiltInThemeDefinition {
  name: string;
  settings: ThemeSettings;
}

/**
 * Original built-in themes shipped with WorshipCastBGC. These are cosmetic
 * presets only (no third-party assets), so they are safe to bundle.
 */
export const BUILT_IN_THEMES: BuiltInThemeDefinition[] = [
  {
    name: 'Sanctuary',
    settings: { ...DEFAULT_THEME_SETTINGS },
  },
  {
    name: 'Midnight Gold',
    settings: {
      ...DEFAULT_THEME_SETTINGS,
      backgroundColor: '#0a0b12',
      color: '#f7c15c',
      fontFamily: 'Merriweather',
      fontWeight: 700,
      outlineWidth: 0,
      shadow: true,
      shadowBlur: 26,
      shadowColor: '#3b2a07',
      transition: 'fade',
    },
  },
  {
    name: 'Clean Stage',
    settings: {
      ...DEFAULT_THEME_SETTINGS,
      backgroundColor: '#101820',
      color: '#f5f7fa',
      fontFamily: 'Inter',
      fontSize: 56,
      fontWeight: 500,
      outlineWidth: 0,
      shadow: false,
      transition: 'slide',
    },
  },
  {
    name: 'Bold Proclamation',
    settings: {
      ...DEFAULT_THEME_SETTINGS,
      backgroundColor: '#000000',
      color: '#ffffff',
      fontFamily: 'Oswald',
      fontSize: 72,
      fontWeight: 700,
      uppercase: true,
      outlineWidth: 4,
      outlineColor: '#000000',
      shadow: true,
      shadowBlur: 10,
      transition: 'zoom',
    },
  },
  {
    name: 'Serene Blue',
    settings: {
      ...DEFAULT_THEME_SETTINGS,
      backgroundColor: '#0b1f33',
      color: '#e9f4ff',
      fontFamily: 'Merriweather',
      fontSize: 58,
      fontWeight: 400,
      lineHeight: 1.35,
      outlineWidth: 1,
      transition: 'fade',
    },
  },
];

/** Merge partial settings (from a slide override or an import) onto a base theme. */
export function mergeThemeSettings(
  base: ThemeSettings,
  override?: Partial<ThemeSettings> | null,
): ThemeSettings {
  if (!override) return { ...base };
  const merged = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (value === undefined) continue;
    // Only copy keys that exist on the theme so stray JSON cannot leak through.
    if (key in base) {
      (merged as unknown as Record<string, unknown>)[key] = value;
    }
  }
  return merged;
}

export const THEME_FONT_OPTIONS = [
  { label: 'Inter (sans-serif)', value: 'Inter' },
  { label: 'Merriweather (serif)', value: 'Merriweather' },
  { label: 'Oswald (condensed)', value: 'Oswald' },
  { label: 'Segoe UI', value: 'Segoe UI' },
  { label: 'Arial', value: 'Arial' },
  { label: 'Georgia', value: 'Georgia' },
  { label: 'Times New Roman', value: 'Times New Roman' },
  { label: 'Verdana', value: 'Verdana' },
  { label: 'Trebuchet MS', value: 'Trebuchet MS' },
  { label: 'Tahoma', value: 'Tahoma' },
] as const;
