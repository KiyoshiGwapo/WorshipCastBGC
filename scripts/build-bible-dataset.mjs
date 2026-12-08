#!/usr/bin/env node
/**
 * Convert a public-domain Bible JSON file into the format WorshipCastBGC imports.
 *
 * Usage:
 *   node scripts/build-bible-dataset.mjs <input.json> <output.json> [TRANSLATION] ["Display name"]
 *
 * Input formats understood by this helper:
 *   - [{ "name": "Genesis", "chapters": [["verse 1", "verse 2"]] }, ...]
 *   - { "translation": "KJV", "name": "...", "license": "...", "books": [...] }
 *
 * Other shapes (for example chapter objects with verse objects) are handled by the
 * in-app importer, which also validates and normalises every verse.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const [, , inputPath, outputPath, translationArg, nameArg] = process.argv;

if (!inputPath || !outputPath) {
  console.error(
    'Usage: node scripts/build-bible-dataset.mjs <input.json> <output.json> [TRANSLATION] ["Display name"]',
  );
  process.exit(1);
}

const raw = JSON.parse(readFileSync(inputPath, 'utf8'));

function normaliseBookChapters(chapters) {
  if (!Array.isArray(chapters)) return null;
  const result = [];
  for (const chapter of chapters) {
    if (!Array.isArray(chapter)) return null;
    result.push(
      chapter.map((verse) =>
        String(verse ?? '')
          .replace(/\s+/g, ' ')
          .trim(),
      ),
    );
  }
  return result;
}

let books = [];
let translation = translationArg;
let name = nameArg;

if (Array.isArray(raw)) {
  books = raw
    .filter((book) => book && typeof book === 'object')
    .map((book) => ({
      name: String(book.name ?? book.book ?? book.abbrev ?? '').trim(),
      chapters: normaliseBookChapters(book.chapters),
    }))
    .filter((book) => book.name && book.chapters);
} else if (raw && Array.isArray(raw.books)) {
  translation = translationArg ?? raw.translation;
  name = nameArg ?? raw.name;
  books = raw.books
    .filter((book) => book && typeof book === 'object')
    .map((book) => ({
      name: String(book.name ?? book.book ?? '').trim(),
      chapters: normaliseBookChapters(book.chapters),
    }))
    .filter((book) => book.name && book.chapters);
  if (raw.license) {
    process.stdout.write(`Source license: ${raw.license}\n`);
  }
}

if (books.length === 0) {
  console.error('No books with chapter/verse arrays were found in that file.');
  process.exit(1);
}

if (!translation) {
  console.error('A translation code is required for array input (third argument).');
  process.exit(1);
}

const verseCount = books.reduce(
  (total, book) => total + book.chapters.reduce((sum, chapter) => sum + chapter.length, 0),
  0,
);

const payload = {
  translation: String(translation).toUpperCase(),
  name: name ?? String(translation).toUpperCase(),
  license:
    (raw && !Array.isArray(raw) && raw.license) || 'Public domain — verify before redistribution',
  books,
};

writeFileSync(outputPath, JSON.stringify(payload));
console.log(`Wrote ${verseCount} verses across ${books.length} books to ${outputPath}`);
