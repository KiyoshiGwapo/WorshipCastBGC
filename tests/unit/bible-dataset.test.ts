import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BibleService, parseBibleDataset } from '../../electron/services/bible-service';
import { SettingsService } from '../../electron/services/settings-service';
import { AppError } from '../../electron/utils/errors';
import { createTestDatabase, type TestDatabase } from '../helpers/database';

/**
 * The datasets that ship in `public/sample-data/bible`.
 *
 * These are the files the first-launch seeder imports, so a parser regression here
 * means the app starts with an empty Bible. The importer used to read a
 * `[["verse one"], …]` chapter list as "chapter objects" and store zero verses.
 */

const DATASET_DIRECTORY = path.join(process.cwd(), 'public', 'sample-data', 'bible');
const FILES = ['kjv.json', 'rvr.json'];

let context: TestDatabase;
let bible: BibleService;
let settings: SettingsService;

beforeAll(() => {
  context = createTestDatabase();
  settings = new SettingsService(context.database.settings);
  bible = new BibleService(context.database.bible, settings);
});

afterAll(() => {
  context.dispose();
});

describe('bundled Bible datasets', () => {
  it('imports every bundled translation with its verses', () => {
    for (const file of FILES) {
      bible.importFromFile(path.join(DATASET_DIRECTORY, file));
    }
    expect(bible.translations().map((entry) => [entry.id, entry.verseCount])).toEqual([
      ['KJV', 31102],
      ['RVR', 31084],
    ]);
  });

  it('reads English and Spanish text from the same books', () => {
    expect(bible.verses('Genesis', 1, 'KJV')[0].text).toContain('In the beginning God created');
    expect(bible.verses('Genesis', 1, 'RVR')[0].text).toContain('EN el principio crió Dios');
    expect(bible.search({ text: 'principio', translation: 'RVR', limit: 5 }).total).toBeGreaterThan(
      0,
    );
  });

  it('maps roman-numeral book names to the canonical order', () => {
    const books = bible.books('RVR').map((entry) => entry.book);
    expect(books).toHaveLength(66);
    expect(books[8]).toBe('1 Samuel');
    expect(books[65]).toBe('Revelation');
  });

  it('still reads chapter-object datasets', () => {
    const dataset = parseBibleDataset({
      translation: 'OBJ',
      name: 'Object format',
      books: [
        {
          name: 'Genesis',
          chapters: [
            {
              chapter: 1,
              verses: [
                { verse: 1, text: 'First' },
                { verse: 2, text: 'Second' },
              ],
            },
          ],
        },
      ],
    });
    expect(dataset.books[0].chapters).toEqual([['First', 'Second']]);
  });

  it('rejects a dataset with no readable verses', () => {
    expect(() => parseBibleDataset({ translation: 'BAD', name: 'Bad', books: [] })).toThrowError(
      AppError,
    );

    expect(fs.existsSync(path.join(DATASET_DIRECTORY, FILES[0]))).toBe(true);
  });
});

/** Spanish book names in canonical order, as a licensed NVI export would list them. */
const SPANISH_BOOKS = [
  'Génesis',
  'Éxodo',
  'Levítico',
  'Números',
  'Deuteronomio',
  'Josué',
  'Jueces',
  'Rut',
  '1 Samuel',
  '2 Samuel',
  '1 Reyes',
  '2 Reyes',
  '1 Crónicas',
  '2 Crónicas',
  'Esdras',
  'Nehemías',
  'Ester',
  'Job',
  'Salmos',
  'Proverbios',
  'Eclesiastés',
  'Cantares',
  'Isaías',
  'Jeremías',
  'Lamentaciones',
  'Ezequiel',
  'Daniel',
  'Oseas',
  'Joel',
  'Amós',
  'Obadías',
  'Jonás',
  'Miqueas',
  'Nahúm',
  'Habacuc',
  'Sofonías',
  'Hageo',
  'Zacarías',
  'Malaquías',
  'Mateo',
  'Marcos',
  'Lucas',
  'Juan',
  'Hechos',
  'Romanos',
  '1 Corintios',
  '2 Corintios',
  'Gálatas',
  'Efesios',
  'Filipenses',
  'Colosenses',
  '1 Tesalonicenses',
  '2 Tesalonicenses',
  '1 Timoteo',
  '2 Timoteo',
  'Tito',
  'Filemón',
  'Hebreos',
  'Santiago',
  '1 Pedro',
  '2 Pedro',
  '1 Juan',
  '2 Juan',
  '3 Juan',
  'Judas',
  'Apocalipsis',
];

/**
 * A licensed translation (the NVI and NIV are copyrighted by Biblica) is imported by
 * the operator, never bundled. These tests use placeholder verse text, not the real
 * NVI wording, and check the whole file-to-database path.
 */
describe('operator-imported licensed translation', () => {
  it('imports a Spanish-named dataset with a byte-order mark into canonical order', () => {
    const file = path.join(context.directory, 'nvi.json');
    const dataset = {
      translation: 'NVI',
      name: 'Nueva Versión Internacional',
      copyright: 'Licensed to this church by Biblica',
      books: SPANISH_BOOKS.map((name) => ({
        name,
        chapters: [
          {
            chapter: 1,
            verses: [{ verse: 1, text: `Texto de prueba para ${name}` }],
          },
        ],
      })),
    };
    fs.writeFileSync(file, `\uFEFF${JSON.stringify(dataset)}`, 'utf8');

    const result = bible.importFromFile(file);
    expect(result.translation).toBe('NVI');
    expect(result.verses).toBe(66);

    const stored = bible.translations().find((entry) => entry.id === 'NVI');
    expect(stored).toMatchObject({
      name: 'Nueva Versión Internacional',
      license: 'Licensed to this church by Biblica',
      verseCount: 66,
    });

    const books = bible.books('NVI').map((entry) => entry.book);
    expect(books).toHaveLength(66);
    expect(books[0]).toBe('Genesis');
    expect(books[8]).toBe('1 Samuel');
    expect(books[18]).toBe('Psalms');
    expect(books[65]).toBe('Revelation');

    // The licensed text sits beside the bundled translations, never over them.
    expect(bible.translations().find((entry) => entry.id === 'KJV')?.verseCount).toBe(31102);
  });

  it('reads the imported text with Spanish or English references', () => {
    expect(bible.verses('Genesis', 1, 'NVI')[0].text).toContain('Texto de prueba para Génesis');
    expect(bible.parseReference('Juan 1:1', 'NVI')?.book).toBe('John');
    expect(bible.parseReference('John 1:1', 'NVI')?.translation).toBe('NVI');
    // Words match in any order, so "Juan" also finds "1 Juan" and "2 Juan".
    expect(bible.search({ text: 'prueba para Juan', translation: 'NVI' }).total).toBe(4);
  });

  it('takes the translation code from the file name for an array dataset', () => {
    const file = path.join(context.directory, 'lbla.json');
    fs.writeFileSync(
      file,
      JSON.stringify([{ name: 'Juan', chapters: [['En el principio era el Verbo']] }]),
      'utf8',
    );
    const result = bible.importFromFile(file);
    expect(result.translation).toBe('LBLA');
    expect(bible.verses('John', 1, 'LBLA')[0].text).toContain('En el principio');
    expect(bible.translations().find((entry) => entry.id === 'KJV')?.verseCount).toBe(31102);
  });

  it('refuses an array dataset when neither the file nor the file name gives a code', () => {
    const file = path.join(context.directory, '---.json');
    fs.writeFileSync(file, JSON.stringify([{ name: 'Juan', chapters: [['Texto']] }]), 'utf8');
    expect(() => bible.importFromFile(file)).toThrowError(/translation code/i);
    expect(bible.translations()).toHaveLength(4);
    expect(bible.translations().find((entry) => entry.id === 'KJV')?.verseCount).toBe(31102);
  });

  // This runs last in the file because it removes the licensed translation above.
  it('moves the saved default translation when the default is removed', () => {
    settings.update({ defaultBibleTranslation: 'NVI' });

    expect(bible.removeTranslation('NVI')).toBe('KJV');
    expect(settings.get().defaultBibleTranslation).toBe('KJV');
    expect(bible.translations().map((entry) => entry.id)).not.toContain('NVI');
  });

  it('leaves the saved default alone when another translation is removed', () => {
    settings.update({ defaultBibleTranslation: 'RVR' });

    expect(bible.removeTranslation('LBLA')).toBe('RVR');
    expect(settings.get().defaultBibleTranslation).toBe('RVR');
  });
});
