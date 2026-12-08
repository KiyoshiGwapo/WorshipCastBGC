import fs from 'node:fs';
import path from 'node:path';
import type { MediaAsset, MediaQuery, MediaType } from '../../shared/models';
import { IMAGE_EXTENSIONS, MEDIA_CATEGORIES, VIDEO_EXTENSIONS } from '../../shared/constants';
import type { MediaRepository } from '../database/repositories/media-repository';
import { AppError } from '../utils/errors';
import {
  assertInside,
  copyIntoDirectory,
  ensureDir,
  isPathInside,
  listFilesRecursive,
  removeFileIfExists,
} from '../utils/files';
import { readImageSize } from '../utils/image-size';
import { createLogger } from '../utils/logger';

const log = createLogger('media');

const MIME_BY_EXTENSION: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ogv': 'video/ogg',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
};

export function mimeTypeForFile(fileName: string): string {
  return MIME_BY_EXTENSION[path.extname(fileName).toLowerCase()] ?? 'application/octet-stream';
}

export function mediaTypeFor(fileName: string): MediaType | null {
  const extension = path.extname(fileName).toLowerCase();
  if ((IMAGE_EXTENSIONS as readonly string[]).includes(extension)) return 'image';
  if ((VIDEO_EXTENSIONS as readonly string[]).includes(extension)) return 'video';
  return null;
}

/**
 * The managed media library: every imported image and video is copied into
 * `<userData>/media` and referenced by file name only, so presentations keep
 * working after the app is moved, updated or backed up.
 */
export class MediaService {
  constructor(
    private readonly repository: MediaRepository,
    private readonly mediaDirectory: string,
  ) {
    ensureDir(this.mediaDirectory);
  }

  get directory(): string {
    return this.mediaDirectory;
  }

  list(query: MediaQuery = {}): MediaAsset[] {
    return this.repository.list(query).map((asset) => this.withMissingFlag(asset));
  }

  get(id: number): MediaAsset {
    const asset = this.repository.findById(id);
    if (!asset) throw new AppError('NOT_FOUND', 'That media file is no longer in the library.');
    return this.withMissingFlag(asset);
  }

  categories(): string[] {
    return [...MEDIA_CATEGORIES];
  }

  /**
   * Copy files into the managed media folder and register them in the database.
   * Unsupported files are reported individually; the rest still import.
   */
  importFiles(sourcePaths: string[]): MediaAsset[] {
    if (sourcePaths.length === 0) {
      throw new AppError('VALIDATION', 'No files were selected.');
    }

    const imported: MediaAsset[] = [];
    const rejected: string[] = [];

    for (const sourcePath of sourcePaths) {
      try {
        if (!fs.existsSync(sourcePath) || !fs.statSync(sourcePath).isFile()) {
          rejected.push(path.basename(sourcePath));
          continue;
        }
        const type = mediaTypeFor(sourcePath);
        if (!type) {
          rejected.push(path.basename(sourcePath));
          continue;
        }

        const fileName = copyIntoDirectory(sourcePath, this.mediaDirectory);
        const absolutePath = path.join(this.mediaDirectory, fileName);
        const extension = path.extname(fileName).toLowerCase();
        const stats = fs.statSync(absolutePath);

        let width: number | null = null;
        let height: number | null = null;
        if (type === 'image') {
          const dimensions = readImageSize(fs.readFileSync(absolutePath));
          width = dimensions?.width ?? null;
          height = dimensions?.height ?? null;
        }

        const asset = this.repository.create({
          name: path.basename(fileName, path.extname(fileName)),
          fileName,
          type,
          mimeType: MIME_BY_EXTENSION[extension] ?? '',
          sizeBytes: stats.size,
          width,
          height,
          category: type === 'video' ? 'Video' : 'Image',
        });
        imported.push(asset);
      } catch (error) {
        log.error(`Failed to import ${sourcePath}`, error);
        rejected.push(path.basename(sourcePath));
      }
    }

    if (imported.length === 0) {
      throw new AppError(
        'UNSUPPORTED_MEDIA',
        `None of the selected files could be imported. Supported images: ${IMAGE_EXTENSIONS.join(
          ', ',
        )}. Supported videos: ${VIDEO_EXTENSIONS.join(', ')}.`,
      );
    }
    if (rejected.length > 0) {
      log.warn(`Skipped unsupported or unreadable files: ${rejected.join(', ')}`);
    }

    log.info(`Imported ${imported.length} media file(s)`);
    return imported;
  }

  update(id: number, patch: { name?: string; category?: string }): MediaAsset {
    return this.withMissingFlag(this.repository.update(id, patch));
  }

  /** Remove the database entry and the copied file. */
  remove(id: number): void {
    const asset = this.repository.remove(id);
    removeFileIfExists(path.join(this.mediaDirectory, asset.fileName));
  }

  /** Absolute path of a managed file, guarded against path traversal. */
  absolutePath(fileName: string): string {
    const candidate = path.join(this.mediaDirectory, fileName);
    assertInside(this.mediaDirectory, candidate, 'media file');
    return candidate;
  }

  /** `wcmedia://file/<name>` URL used by every renderer surface. */
  url(fileName: string): string {
    return `wcmedia://file/${encodeURIComponent(fileName)}`;
  }

  /**
   * Rebuild the library after files were added or removed outside the app.
   * Missing database rows are flagged (never deleted) so the operator decides.
   */
  rescan(): MediaAsset[] {
    ensureDir(this.mediaDirectory);
    const files = listFilesRecursive(this.mediaDirectory);
    const known = new Map(this.repository.list().map((asset) => [asset.fileName, asset]));

    for (const filePath of files) {
      const relative = path.relative(this.mediaDirectory, filePath).split(path.sep).join('/');
      if (known.has(relative)) continue;
      const type = mediaTypeFor(relative);
      if (!type) continue;
      try {
        const stats = fs.statSync(filePath);
        const dimensions = type === 'image' ? readImageSize(fs.readFileSync(filePath)) : null;
        this.repository.create({
          name: path.basename(relative, path.extname(relative)),
          fileName: relative,
          type,
          mimeType: MIME_BY_EXTENSION[path.extname(relative).toLowerCase()] ?? '',
          sizeBytes: stats.size,
          width: dimensions?.width ?? null,
          height: dimensions?.height ?? null,
          category: type === 'video' ? 'Video' : 'Image',
        });
      } catch (error) {
        log.warn(`Could not register ${relative} during rescan`, error);
      }
    }

    return this.list();
  }

  /** True when the given file name points at an existing managed file. */
  exists(fileName: string): boolean {
    if (!fileName) return false;
    const candidate = path.join(this.mediaDirectory, fileName);
    return isPathInside(this.mediaDirectory, candidate) && fs.existsSync(candidate);
  }

  private withMissingFlag(asset: MediaAsset): MediaAsset {
    return { ...asset, missing: !this.exists(asset.fileName) };
  }
}
