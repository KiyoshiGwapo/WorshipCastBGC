import type { Song, SongInput, SongSection } from '@shared/models';
import { createSection, relabelSections } from '@shared/song';

/**
 * The editable copy of a song used by the editor.
 * Keeping this separate from `Song` makes it explicit which fields are editable and
 * gives undo/redo a small, serialisable unit to snapshot.
 */
export interface SongDraft {
  title: string;
  author: string;
  copyright: string;
  ccliNumber: string;
  category: string;
  notes: string;
  songKey: string;
  tempo: string;
  sections: SongSection[];
}

export function emptyDraft(): SongDraft {
  return {
    title: 'Untitled song',
    author: '',
    copyright: '',
    ccliNumber: '',
    category: '',
    notes: '',
    songKey: '',
    tempo: '',
    sections: [createSection('verse', 'Verse 1')],
  };
}

export function songToDraft(song: Song): SongDraft {
  return {
    title: song.title,
    author: song.author,
    copyright: song.copyright,
    ccliNumber: song.ccliNumber ?? '',
    category: song.category,
    notes: song.notes,
    songKey: song.songKey,
    tempo: song.tempo,
    sections: song.sections.map((section) => ({ ...section })),
  };
}

export function draftToInput(draft: SongDraft): SongInput {
  return {
    title: draft.title.trim() || 'Untitled song',
    author: draft.author,
    copyright: draft.copyright,
    ccliNumber: draft.ccliNumber.trim() || null,
    category: draft.category,
    notes: draft.notes,
    songKey: draft.songKey,
    tempo: draft.tempo,
    sections: draft.sections,
  };
}

/** Add a section of the requested type with a sensible label. */
export function addSection(draft: SongDraft, type: SongSection['type']): SongDraft {
  const verseCount = draft.sections.filter((section) => section.type === 'verse').length + 1;
  const label =
    type === 'verse' ? `Verse ${verseCount}` : type.charAt(0).toUpperCase() + type.slice(1);
  return { ...draft, sections: [...draft.sections, createSection(type, label)] };
}

export function removeSection(draft: SongDraft, index: number): SongDraft {
  return { ...draft, sections: relabelSections(draft.sections.filter((_, i) => i !== index)) };
}

export function moveSection(draft: SongDraft, from: number, to: number): SongDraft {
  if (from === to || from < 0 || from >= draft.sections.length) return draft;
  const sections = [...draft.sections];
  const [section] = sections.splice(from, 1);
  sections.splice(Math.max(0, Math.min(to, sections.length)), 0, section);
  return { ...draft, sections: relabelSections(sections) };
}

export function draftSignature(draft: SongDraft): string {
  return JSON.stringify(draft);
}
