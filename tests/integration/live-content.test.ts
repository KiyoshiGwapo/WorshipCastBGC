import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BibleService } from '../../electron/services/bible-service';
import {
  LiveContentService,
  type LiveContentDependencies,
} from '../../electron/services/live-content-service';
import { SettingsService } from '../../electron/services/settings-service';
import type { ScheduleItem } from '../../shared/models';
import { DEFAULT_THEME_SETTINGS } from '../../shared/themes';
import { createTestDatabase, type TestDatabase } from '../helpers/database';

/**
 * A schedule Bible item is resolved only when the operator takes it, so a missing
 * default translation must not pass silently. The old code fell back to whatever
 * translation was installed, which put scripture on screen that nobody chose.
 */

const KJV_DATASET = path.join(process.cwd(), 'public', 'sample-data', 'bible', 'kjv.json');

let context: TestDatabase;
let settings: SettingsService;
let content: LiveContentService;

function bibleItem(detail: string): ScheduleItem {
  return { id: 'item-1', type: 'bible', refId: null, title: 'Scripture', detail, note: '' };
}

beforeEach(() => {
  context = createTestDatabase();
  settings = new SettingsService(context.database.settings);
  const bible = new BibleService(context.database.bible, settings);
  bible.importFromFile(KJV_DATASET);

  // Only the Bible, settings and theme paths matter for these tests; the other
  // services are here to satisfy the constructor.
  content = new LiveContentService({
    songs: { get: () => undefined },
    bible,
    presentations: { findById: () => null },
    media: {
      get: () => undefined,
      exists: () => true,
      url: (fileName: string) => `wcmedia://file/${fileName}`,
    },
    themes: { resolveSettings: () => DEFAULT_THEME_SETTINGS },
    live: { load: () => undefined },
    settings,
  } as unknown as LiveContentDependencies);
});

afterEach(() => {
  context.dispose();
});

describe('schedule Bible items', () => {
  it('resolves a passage with the saved default translation', () => {
    settings.update({ defaultBibleTranslation: 'KJV' });

    const resolved = content.resolveScheduleItem(bibleItem('John 3:16'));

    expect(resolved.error).toBeNull();
    expect(resolved.payload?.sourceType).toBe('schedule');
    expect(resolved.payload?.sourceTitle).toContain('KJV');
    expect(resolved.payload?.slides[0].text).toContain('For God so loved the world');
  });

  it('reports a clear error when the saved default translation is not installed', () => {
    // The operator removed the translation after it was saved as the default.
    settings.update({ defaultBibleTranslation: 'NVI' });

    const resolved = content.resolveScheduleItem(bibleItem('John 3:16'));

    expect(resolved.payload).toBeNull();
    expect(resolved.error).toMatch(/NVI/);
    expect(resolved.error).toMatch(/not installed/i);
    expect(resolved.error).toMatch(/Settings/);
  });

  it('reports a reference that the local Bible does not have', () => {
    settings.update({ defaultBibleTranslation: 'KJV' });

    const resolved = content.resolveScheduleItem(bibleItem('Hesitations 3:16'));

    expect(resolved.payload).toBeNull();
    expect(resolved.error).toMatch(/Hesitations 3:16/);
    expect(resolved.error).toMatch(/could not be found/i);
  });
});
