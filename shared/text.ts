import { MAX_CHARS_PER_SLIDE, MAX_LINES_PER_SLIDE } from './constants';

/**
 * Pure text helpers shared by the main process (slide generation) and the renderer
 * (live previews). Keeping them here guarantees the projector and the operator
 * preview paginate lyrics identically.
 */

export interface PaginateOptions {
  maxLines?: number;
  maxChars?: number;
}

/** Split text into display lines, removing leading/trailing blank lines. */
export function toLines(text: string): string[] {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  while (lines.length > 0 && lines[0].trim() === '') lines.shift();
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
  return lines;
}

/**
 * Split text into slide-sized chunks.
 *
 * - A blank line always starts a new slide (how worship leaders write lyrics).
 * - A slide holds at most `maxLines` lines and roughly `maxChars` characters.
 * - A single line longer than `maxChars` still gets its own slide.
 */
export function paginateText(text: string, options: PaginateOptions = {}): string[] {
  const maxLines = options.maxLines ?? MAX_LINES_PER_SLIDE;
  const maxChars = options.maxChars ?? MAX_CHARS_PER_SLIDE;
  const lines = toLines(text);
  if (lines.length === 0) return [];

  const pages: string[] = [];
  let current: string[] = [];
  let currentChars = 0;

  const flush = () => {
    if (current.length > 0) {
      pages.push(current.join('\n').trim());
      current = [];
      currentChars = 0;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line === '') {
      flush();
      continue;
    }
    const wouldOverflowChars = currentChars + line.length > maxChars;
    const wouldOverflowLines = current.length >= maxLines;
    if (current.length > 0 && (wouldOverflowChars || wouldOverflowLines)) {
      flush();
    }
    current.push(line);
    currentChars += line.length + 1;
  }
  flush();

  return pages;
}

/** Build a human readable scripture reference, e.g. "John 3:16-18". */
export function formatPassageReference(
  book: string,
  chapter: number,
  startVerse: number,
  endVerse: number,
): string {
  return endVerse > startVerse
    ? `${book} ${chapter}:${startVerse}-${endVerse}`
    : `${book} ${chapter}:${startVerse}`;
}

/** Normalise whitespace so searches and comparisons behave consistently. */
export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

/** Shorten a string, adding an ellipsis when it is cut. */
export function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

/** Sort helper that ignores leading articles ("The", "A", "An"). */
export function sortKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/^(the|a|an)\s+/, '')
    .trim();
}

/** Word-wrap helper used by the stage/remote surfaces (plain text containers). */
export function wrapLines(text: string, maxCharsPerLine: number): string[] {
  const lines: string[] = [];
  for (const line of toLines(text)) {
    if (line.length <= maxCharsPerLine) {
      lines.push(line);
      continue;
    }
    let rest = line;
    while (rest.length > maxCharsPerLine) {
      const breakAt = rest.lastIndexOf(' ', maxCharsPerLine);
      const cut = breakAt > 0 ? breakAt : maxCharsPerLine;
      lines.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest.length > 0) lines.push(rest);
  }
  return lines;
}
