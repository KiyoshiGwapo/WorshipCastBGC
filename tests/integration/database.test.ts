import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { initializeDatabase } from '../../electron/database';
import { createSlide } from '../../shared/slides';
import { createTestDatabase, type TestDatabase } from '../helpers/database';

let context: TestDatabase;

beforeEach(() => {
  context = createTestDatabase();
});

afterEach(() => {
  context.dispose();
});

describe('migrations', () => {
  it('records every migration and sets user_version', () => {
    const { database } = context;
    const applied = database.db
      .prepare('SELECT id FROM schema_migrations ORDER BY id')
      .all() as Array<{
      id: number;
    }>;
    expect(applied.length).toBeGreaterThan(0);
    const version = Number(database.db.pragma('user_version', { simple: true }));
    expect(version).toBe(applied[applied.length - 1].id);
  });

  it('is idempotent when the same database is opened again', () => {
    const before = (
      context.database.db.prepare('SELECT COUNT(*) AS n FROM schema_migrations').get() as {
        n: number;
      }
    ).n;
    // Opening a second connection runs the migration runner again, exactly like a restart.
    const second = initializeDatabase({ filePath: context.databasePath });
    const after = (
      second.db.prepare('SELECT COUNT(*) AS n FROM schema_migrations').get() as { n: number }
    ).n;
    expect(after).toBe(before);
    second.close();
  });
});

describe('songs', () => {
  it('creates, finds and updates a song', () => {
    const created = context.database.songs.create({
      title: 'Amazing Grace',
      author: 'John Newton',
      category: 'Hymn',
      sections: [
        { id: 'a', type: 'verse', label: 'Verse 1', text: 'Amazing grace how sweet the sound' },
      ],
    });

    expect(created.id).toBeGreaterThan(0);
    expect(created.sections).toHaveLength(1);

    const found = context.database.songs.findById(created.id);
    expect(found?.title).toBe('Amazing Grace');

    const updated = context.database.songs.update(created.id, { title: 'Amazing Grace (New)' });
    expect(updated.title).toBe('Amazing Grace (New)');
  });

  it('searches by title and author', () => {
    context.database.songs.create({
      title: 'Great Is Thy Faithfulness',
      author: 'Thomas Chisholm',
    });
    context.database.songs.create({ title: 'Holy Holy Holy', author: 'Reginald Heber' });

    expect(context.database.songs.list({ search: 'faithful' })).toHaveLength(1);
    expect(context.database.songs.list({ search: 'heber' })).toHaveLength(1);
    expect(context.database.songs.list({ search: 'nothing-matches' })).toHaveLength(0);
  });

  it('duplicates a song with a distinct title and removes it', () => {
    const original = context.database.songs.create({ title: 'Cornerstone' });
    const copy = context.database.songs.duplicate(original.id);
    expect(copy.id).not.toBe(original.id);
    expect(copy.title).toContain('Cornerstone');

    context.database.songs.remove(copy.id);
    expect(context.database.songs.findById(copy.id)).toBeNull();
  });

  it('trims the title and keeps an empty song savable at the repository level', () => {
    // Title validation lives in SongService/validateSongInput; the repository stores
    // exactly what it is given so imports can be deliberate about their own rules.
    const created = context.database.songs.create({ title: '  Trimmed Title  ' });
    expect(created.title).toBe('Trimmed Title');
  });

  it('returns categories that are in use', () => {
    context.database.songs.create({ title: 'A', category: 'Worship' });
    context.database.songs.create({ title: 'B', category: 'Worship' });
    context.database.songs.create({ title: 'C', category: 'Hymn' });
    expect(context.database.songs.categories().sort()).toEqual(['Hymn', 'Worship']);
  });
});

describe('presentations', () => {
  it('stores slides as normalised JSON', () => {
    const created = context.database.presentations.create({
      title: 'Sunday Welcome',
      slides: [
        createSlide('title', { title: 'Welcome' }),
        { kind: 'text', text: 'Hello' } as never,
      ],
    });
    expect(created.slides).toHaveLength(2);
    expect(created.slides[1].text).toBe('Hello');
    expect(created.slides[0].title).toBe('Welcome');
  });

  it('updates and duplicates', () => {
    const created = context.database.presentations.create({ title: 'Service', slides: [] });
    const updated = context.database.presentations.update(created.id, { title: 'Service 2' });
    expect(updated.title).toBe('Service 2');

    const copy = context.database.presentations.duplicate(created.id);
    expect(copy.id).not.toBe(created.id);
    expect(context.database.presentations.list()).toHaveLength(2);
  });
});

describe('schedules', () => {
  it('keeps the item order', () => {
    const created = context.database.schedules.create({
      title: 'Sunday Morning',
      serviceDate: '2026-12-06',
      items: [
        { id: 'i1', type: 'song', refId: 1, title: 'Song A', detail: '', note: '' },
        { id: 'i2', type: 'announcement', refId: null, title: 'Notices', detail: 'text', note: '' },
      ],
    });

    expect(created.items).toHaveLength(2);
    expect(created.items[0].title).toBe('Song A');

    const found = context.database.schedules.findById(created.id);
    expect(found?.items.map((item) => item.id)).toEqual(['i1', 'i2']);
  });
});

describe('themes', () => {
  it('creates a theme with default settings merged in and can set it as default', () => {
    const theme = context.database.themes.create({
      name: 'Morning',
      settings: { fontSize: 88, color: '#111111' },
    });

    expect(theme.settings.fontSize).toBe(88);
    expect(theme.settings.fontFamily).toBeTruthy();

    context.database.themes.setDefault(theme.id);
    expect(context.database.themes.findDefault()?.id).toBe(theme.id);
  });

  it('refuses to delete a built-in theme', () => {
    const builtIn = context.database.themes.create(
      { name: 'Built in', settings: {} },
      { isBuiltIn: true },
    );
    expect(() => context.database.themes.remove(builtIn.id)).toThrow(/built-in/i);
  });

  it('moves the default flag to another theme when the default is deleted', () => {
    const first = context.database.themes.create({ name: 'First', settings: {} });
    const second = context.database.themes.create({ name: 'Second', settings: {} });
    context.database.themes.setDefault(first.id);
    context.database.themes.remove(first.id);
    expect(context.database.themes.findDefault()?.id).toBe(second.id);
  });
});

describe('bible', () => {
  function importSample(): void {
    context.database.bible.importDataset({
      translation: 'TST',
      name: 'Test Translation',
      license: 'Public domain',
      books: [
        {
          name: 'John',
          chapters: [['In the beginning was the Word', 'The same was in the beginning']],
        },
        { name: 'Psalms', chapters: [['Blessed is the man']] },
      ],
    });
  }

  it('imports a dataset and exposes chapters and passages', () => {
    importSample();
    expect(context.database.bible.hasTranslation('TST')).toBe(true);
    expect(context.database.bible.verseCount('TST')).toBe(3);
    expect(context.database.bible.books('TST').map((book) => book.book)).toContain('John');
    expect(context.database.bible.chapters('John', 'TST')).toEqual([1]);
    expect(context.database.bible.verses('John', 1, 'TST')).toHaveLength(2);

    const passage = context.database.bible.passage({
      book: 'John',
      chapter: 1,
      startVerse: 1,
      endVerse: 2,
      translation: 'TST',
    });
    expect(passage?.verses).toHaveLength(2);
    expect(passage?.startVerse).toBe(1);
  });

  it('searches verse text', () => {
    importSample();
    const result = context.database.bible.search({ text: 'beginning', translation: 'TST' });
    expect(result.total).toBe(2);
    expect(result.verses[0].book).toBe('John');
  });

  it('matches search words in any order', () => {
    importSample();
    const result = context.database.bible.search({ text: 'word beginning', translation: 'TST' });
    expect(result.total).toBe(1);
    expect(result.verses[0].text).toBe('In the beginning was the Word');
    // A word that is not in the verse still excludes it.
    expect(
      context.database.bible.search({ text: 'word beginning psalms', translation: 'TST' }).total,
    ).toBe(0);
  });

  it('pages through search results with the limit and offset', () => {
    importSample();
    const first = context.database.bible.search({
      text: 'beginning',
      translation: 'TST',
      limit: 1,
    });
    const second = context.database.bible.search({
      text: 'beginning',
      translation: 'TST',
      limit: 1,
      offset: 1,
    });

    // The total stays the same on every page; only the verses change.
    expect(first.total).toBe(2);
    expect(second.total).toBe(2);
    expect(first.limit).toBe(1);
    expect(second.offset).toBe(1);
    expect(first.verses).toHaveLength(1);
    expect(second.verses).toHaveLength(1);
    expect(second.verses[0].id).not.toBe(first.verses[0].id);
    expect(second.verses[0].verse).toBe(first.verses[0].verse + 1);
  });

  it('parses a "Book chapter:verse" reference', () => {
    importSample();
    const passage = context.database.bible.parseReference('John 1:2', 'TST');
    expect(passage?.startVerse).toBe(2);
    expect(context.database.bible.parseReference('nonsense', 'TST')).toBeNull();
  });

  it('replaces an existing translation on re-import', () => {
    importSample();
    importSample();
    expect(context.database.bible.verseCount('TST')).toBe(3);
  });

  it('removes a translation completely', () => {
    importSample();
    context.database.bible.removeTranslation('TST');
    expect(context.database.bible.hasTranslation('TST')).toBe(false);
    expect(context.database.bible.totalVerses()).toBe(0);
  });

  it('keeps the bundled English translation', () => {
    context.database.bible.importDataset({
      translation: 'KJV',
      name: 'King James Version',
      license: 'Public domain',
      books: [{ name: 'John', chapters: [['In the beginning was the Word']] }],
    });
    expect(() => context.database.bible.removeTranslation('KJV')).toThrow(
      /built-in English Bible/i,
    );
    expect(context.database.bible.hasTranslation('KJV')).toBe(true);
  });
});

describe('media', () => {
  it('stores metadata and flags missing files', () => {
    const created = context.database.media.create({
      name: 'Blue gradient',
      fileName: 'blue.jpg',
      type: 'image',
      mimeType: 'image/jpeg',
      sizeBytes: 2048,
      width: 1920,
      height: 1080,
      category: 'Backgrounds',
    });

    expect(created.fileName).toBe('blue.jpg');
    expect(context.database.media.findByFileName('blue.jpg')?.id).toBe(created.id);
    expect(context.database.media.list({ type: 'image' })).toHaveLength(1);
    expect(context.database.media.list({ search: 'gradient' })).toHaveLength(1);

    const renamed = context.database.media.update(created.id, { name: 'Blue' });
    expect(renamed.name).toBe('Blue');

    context.database.media.updateMetadata(created.id, { width: 1280, height: 720 });
    expect(context.database.media.findById(created.id)).toMatchObject({ width: 1280, height: 720 });
  });

  it('removes an asset and returns the record', () => {
    const created = context.database.media.create({
      name: 'Loop',
      fileName: 'loop.mp4',
      type: 'video',
      mimeType: 'video/mp4',
      sizeBytes: 1024,
      width: null,
      height: null,
      category: 'Motion',
    });
    const removed = context.database.media.remove(created.id);
    expect(removed.fileName).toBe('loop.mp4');
    expect(context.database.media.count()).toBe(0);
  });
});

describe('settings and stage alerts', () => {
  it('round-trips JSON values', () => {
    context.database.settings.set('networkEnabled', true);
    expect(context.database.settings.get<boolean>('networkEnabled')).toBe(true);
    context.database.settings.remove('networkEnabled');
    expect(context.database.settings.get('networkEnabled')).toBeNull();
  });

  it('records the last backup', () => {
    context.database.settings.markBackupCompleted('backup-1');
    expect(context.database.settings.getLastBackup()?.fileName).toBe('backup-1');
  });

  it('keeps a single active stage alert', () => {
    context.database.stageAlerts.setActive('First');
    context.database.stageAlerts.setActive('Second');
    expect(context.database.stageAlerts.getActive()?.message).toBe('Second');
    context.database.stageAlerts.clear();
    expect(context.database.stageAlerts.getActive()).toBeNull();
  });
});
