import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MediaService } from '../../electron/services/media-service';
import type { ConvertedSlide } from '../../electron/services/powerpoint-converter';
import { PowerPointImportService } from '../../electron/services/powerpoint-import-service';
import { createTestDatabase, type TestDatabase } from '../helpers/database';

/** Import with a stand-in for PowerPoint, so the rules are tested on any computer. */

const ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0]);
const OLE = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

let context: TestDatabase;
let media: MediaService;
let workFolders: string[];
let convertCalls: number;

function source(name: string, content = ZIP): string {
  const file = path.join(context.directory, name);
  fs.writeFileSync(file, content);
  return file;
}

function service(slides: Array<Partial<ConvertedSlide>>, options: { fail?: Error } = {}) {
  return new PowerPointImportService({
    media,
    presentations: context.database.presentations,
    convert: async (_file, folder) => {
      convertCalls += 1;
      workFolders.push(folder);
      if (options.fail) throw options.fail;
      return slides.map((slide, index) => {
        const imagePath = path.join(folder, `slide-${index + 1}.png`);
        if (slide.imagePath === undefined) fs.writeFileSync(imagePath, PNG);
        return { title: '', notes: '', imagePath, ...slide };
      });
    },
  });
}

beforeEach(() => {
  context = createTestDatabase();
  media = new MediaService(context.database.media, path.join(context.directory, 'media'));
  workFolders = [];
  convertCalls = 0;
});

afterEach(() => context.dispose());

describe('PowerPoint import', () => {
  it('makes a presentation named after the file, with one picture for each slide', async () => {
    const file = source('Sunday sermon.pptx');
    const created = await service([
      { title: 'Welcome', notes: 'Greet everyone\rThen pray' },
      { title: '' },
    ]).importFile(file);

    expect(created.title).toBe('Sunday sermon');
    expect(created.slides.map((slide) => slide.kind)).toEqual(['image', 'image']);
    expect(created.slides.map((slide) => slide.title)).toEqual(['Welcome', 'Slide 2']);
    expect(created.slides[0].notes).toBe('Greet everyone Then pray');
    for (const slide of created.slides) expect(media.exists(slide.imagePath ?? '')).toBe(true);
    expect(
      media
        .list()
        .map((asset) => asset.name)
        .sort(),
    ).toEqual(['Sunday sermon - slide 001', 'Sunday sermon - slide 002']);
  });

  it('leaves the original file alone and removes its working folder', async () => {
    const file = source('Old deck.ppt', OLE);
    await service([{}]).importFile(file);
    expect(fs.readFileSync(file)).toEqual(OLE);
    expect(workFolders.map((folder) => fs.existsSync(folder))).toEqual([false]);
  });

  it('shortens long titles and notes so the presentation can still be saved', async () => {
    const created = await service([{ title: 'T'.repeat(500), notes: 'N'.repeat(9000) }]).importFile(
      source('Long.pptx'),
    );
    expect(created.slides[0].title).toHaveLength(200);
    expect(created.slides[0].notes).toHaveLength(4000);
  });

  it('leaves nothing behind when a slide picture is missing', async () => {
    const broken = service([{}, { imagePath: path.join(context.directory, 'missing.png') }]);
    await expect(broken.importFile(source('Broken.pptx'))).rejects.toThrow(/nothing was imported/i);
    expect(context.database.presentations.list()).toEqual([]);
    expect(media.list()).toEqual([]);
    expect(fs.readdirSync(media.directory)).toEqual([]);
  });

  it('refuses damaged, password-protected and other files without starting PowerPoint', async () => {
    const importer = service([{}]);
    await expect(
      importer.importFile(source('Notes.pptx', Buffer.from('hello world'))),
    ).rejects.toThrow(/damaged/i);
    await expect(importer.importFile(source('Secret.pptx', OLE))).rejects.toThrow(/password/i);
    await expect(importer.importFile(source('Letter.docx'))).rejects.toThrow(/PowerPoint file/i);
    await expect(importer.importFile(path.join(context.directory, 'gone.pptx'))).rejects.toThrow(
      /could not be found/i,
    );
    expect(convertCalls).toBe(0);
  });

  it('explains when every slide is hidden', async () => {
    await expect(service([]).importFile(source('Hidden.pptx'))).rejects.toThrow(/no slides/i);
  });

  it('runs one import at a time and is ready again after a failure', async () => {
    const importer = service([{}]);
    const first = importer.importFile(source('One.pptx'));
    await expect(importer.importFile(source('Two.pptx'))).rejects.toThrow(/already/i);
    await first;

    const failing = service([{}], { fail: new Error('PowerPoint said no') });
    await expect(failing.importFile(source('Three.pptx'))).rejects.toThrow('PowerPoint said no');
    await expect(failing.importFile(source('Three.pptx'))).rejects.toThrow('PowerPoint said no');
    expect(workFolders.some((folder) => fs.existsSync(folder))).toBe(false);
  });
});
