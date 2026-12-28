import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { POWERPOINT_EXTENSIONS } from '../../shared/constants';
import type { MediaAsset, Presentation } from '../../shared/models';
import { createSlide } from '../../shared/slides';
import type { PresentationRepository } from '../database/repositories/presentation-repository';
import { AppError } from '../utils/errors';
import { sanitizeFileName } from '../utils/files';
import { createLogger } from '../utils/logger';
import type { MediaService } from './media-service';
import type { ConvertedSlide, PowerPointConverter } from './powerpoint-converter';

const log = createLogger('powerpoint-import');

// The limits the presentation editor saves with (electron/ipc/schemas.ts).
const MAX_SLIDES = 500;
const MAX_TITLE = 200;
const MAX_NOTES = 4000;

export interface PowerPointImportDependencies {
  media: MediaService;
  presentations: PresentationRepository;
  convert: PowerPointConverter;
}

/**
 * Turns a PowerPoint file into a normal presentation with one full-screen picture for each
 * slide. It works on a copy, and a failed import leaves no slides or pictures behind.
 */
export class PowerPointImportService {
  private busy = false;

  constructor(private readonly deps: PowerPointImportDependencies) {}

  async importFile(filePath: string): Promise<Presentation> {
    if (this.busy) {
      throw new AppError('IMPORT_INVALID', 'A PowerPoint file is already being imported.');
    }
    checkFile(filePath);

    this.busy = true;
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'worshipcast-powerpoint-'));
    try {
      const extension = path.extname(filePath).toLowerCase();
      const copy = path.join(folder, `source${extension}`);
      fs.copyFileSync(filePath, copy);
      const slides = await this.deps.convert(copy, folder);
      const name = path.basename(filePath, path.extname(filePath)).trim() || 'PowerPoint';
      return this.save(name, slides, folder);
    } finally {
      this.busy = false;
      try {
        fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch (error) {
        log.warn(`Could not remove ${folder}`, error);
      }
    }
  }

  private save(name: string, slides: ConvertedSlide[], folder: string): Presentation {
    if (slides.length === 0) {
      throw new AppError('IMPORT_INVALID', 'That file has no slides to show.');
    }
    if (slides.length > MAX_SLIDES) {
      throw new AppError(
        'IMPORT_INVALID',
        `That file has ${slides.length} slides. The most that can be imported is ${MAX_SLIDES}. Split it into smaller files.`,
      );
    }

    const assets: MediaAsset[] = [];
    try {
      const prefix = sanitizeFileName(name).slice(0, 90);
      slides.forEach((slide, index) => {
        const number = String(index + 1).padStart(3, '0');
        const picture = path.join(folder, `${prefix} - slide ${number}.png`);
        fs.renameSync(slide.imagePath, picture);
        assets.push(...this.deps.media.importFiles([picture]));
      });
      const created = this.deps.presentations.create({
        title: name.slice(0, MAX_TITLE),
        description: 'Imported from PowerPoint',
        slides: slides.map((slide, index) =>
          createSlide('image', {
            title: oneLine(slide.title).slice(0, MAX_TITLE) || `Slide ${index + 1}`,
            // The notes box in the editor has one line.
            notes: oneLine(slide.notes).slice(0, MAX_NOTES),
            imagePath: assets[index].fileName,
          }),
        ),
      });
      log.info(`Imported ${slides.length} slide(s) from PowerPoint`);
      return created;
    } catch (error) {
      log.error('The PowerPoint slides could not be saved', error);
      for (const asset of assets) this.deps.media.remove(asset.id);
      throw new AppError(
        'IMPORT_INVALID',
        'The slides could not be saved, so nothing was imported. Check the free space on this laptop and try again.',
        error,
      );
    }
  }
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Catch the usual problems from the first bytes, before PowerPoint is started. */
function checkFile(filePath: string): void {
  const extension = path.extname(filePath).toLowerCase();
  if (!(POWERPOINT_EXTENSIONS as readonly string[]).includes(extension)) {
    throw new AppError(
      'IMPORT_INVALID',
      `Choose a PowerPoint file (${POWERPOINT_EXTENSIONS.join(', ')}).`,
    );
  }

  const start = Buffer.alloc(4);
  try {
    const handle = fs.openSync(filePath, 'r');
    try {
      fs.readSync(handle, start, 0, 4, 0);
    } finally {
      fs.closeSync(handle);
    }
  } catch (error) {
    throw new AppError(
      'IMPORT_INVALID',
      'That file could not be found or opened. If it is open in another program, close it and try again.',
      error,
    );
  }

  const isZip = start.toString('latin1') === 'PK\u0003\u0004';
  const isOle = start.toString('hex') === 'd0cf11e0';
  // The newer formats are zip files. One wrapped in the old container is encrypted.
  if (isOle && extension.endsWith('x')) {
    throw new AppError(
      'IMPORT_INVALID',
      'That file is protected with a password. Open it in PowerPoint, save a copy without a password, and import the copy.',
    );
  }
  if (!isZip && !isOle) {
    throw new AppError('IMPORT_INVALID', 'That file is damaged or is not a PowerPoint file.');
  }
}
