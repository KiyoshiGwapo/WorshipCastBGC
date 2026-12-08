import type { SongSection, SongSectionType } from './models';

/**
 * Song section helpers shared by the editor, the importer and the database.
 */

export const SONG_SECTION_TYPES: Array<{ type: SongSectionType; label: string }> = [
  { type: 'intro', label: 'Intro' },
  { type: 'verse', label: 'Verse' },
  { type: 'chorus', label: 'Chorus' },
  { type: 'bridge', label: 'Bridge' },
  { type: 'outro', label: 'Outro' },
  { type: 'custom', label: 'Custom' },
];

let sectionCounter = 0;

export function createSectionId(): string {
  sectionCounter += 1;
  return `sec-${Date.now().toString(36)}-${sectionCounter}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createSection(type: SongSectionType, label?: string, text = ''): SongSection {
  return {
    id: createSectionId(),
    type,
    label: label ?? defaultSectionLabel(type, 1),
    text,
  };
}

/** A sensible default label: "Verse 2", "Chorus", "Bridge"… */
export function defaultSectionLabel(type: SongSectionType, verseNumber: number): string {
  switch (type) {
    case 'verse':
      return `Verse ${verseNumber}`;
    case 'intro':
      return 'Intro';
    case 'chorus':
      return 'Chorus';
    case 'bridge':
      return 'Bridge';
    case 'outro':
      return 'Outro';
    default:
      return 'Section';
  }
}

/**
 * Number verses sequentially while leaving other section types as-is.
 * Called after adding, removing or reordering sections.
 */
export function relabelSections(sections: SongSection[]): SongSection[] {
  let verseCount = 0;
  return sections.map((section) => {
    if (section.type !== 'verse') return section;
    verseCount += 1;
    return { ...section, label: `Verse ${verseCount}` };
  });
}

export function normalizeSections(sections: SongSection[] | undefined | null): SongSection[] {
  if (!Array.isArray(sections)) return [];
  return sections.map((section, index) => ({
    id: typeof section.id === 'string' && section.id ? section.id : createSectionId(),
    type: isSectionType(section.type) ? section.type : 'custom',
    label:
      typeof section.label === 'string' && section.label.trim().length > 0
        ? section.label
        : `Section ${index + 1}`,
    text: typeof section.text === 'string' ? section.text : '',
  }));
}

export function isSectionType(value: unknown): value is SongSectionType {
  return (
    value === 'intro' ||
    value === 'verse' ||
    value === 'chorus' ||
    value === 'bridge' ||
    value === 'outro' ||
    value === 'custom'
  );
}

/** Plain-text lyric preview used in lists. */
export function songLyricPreview(sections: SongSection[], maxLength = 120): string {
  const text = sections
    .map((section) => section.text)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}
