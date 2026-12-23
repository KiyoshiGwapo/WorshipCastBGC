import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { AppError } from './errors';

/** Create a directory (and parents) if it does not exist. */
export function ensureDir(dirPath: string): string {
  fs.mkdirSync(dirPath, { recursive: true });
  return dirPath;
}

/**
 * Guard against path traversal: the resolved path must stay inside `parent`.
 * Used for the media library and the `wcmedia://` protocol handler.
 */
export function isPathInside(parent: string, candidate: string): boolean {
  const parentResolved = path.resolve(parent);
  const candidateResolved = path.resolve(candidate);
  const relative = path.relative(parentResolved, candidateResolved);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

export function assertInside(parent: string, candidate: string, label = 'file'): string {
  if (!isPathInside(parent, candidate)) {
    throw new AppError(
      'VALIDATION',
      `The requested ${label} is outside the application data folder.`,
    );
  }
  return candidate;
}

/** Characters Windows does not allow in file names. */
const INVALID_FILE_NAME_CHARS = /[<>:"/\\|?*]/g;

/** Strip characters Windows does not allow in file names, including control characters. */
export function sanitizeFileName(name: string): string {
  return Array.from(name)
    .filter((char) => char.charCodeAt(0) >= 32)
    .join('')
    .replace(INVALID_FILE_NAME_CHARS, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

/**
 * Copy a file into a directory without overwriting anything, appending `-1`, `-2`…
 * Returns the final file name (not the full path).
 */
export function copyIntoDirectory(
  sourcePath: string,
  targetDir: string,
  desiredName?: string,
): string {
  ensureDir(targetDir);
  const originalName = sanitizeFileName(desiredName ?? path.basename(sourcePath));
  const extension = path.extname(originalName);
  const stem = path.basename(originalName, extension);
  let candidate = originalName;
  let counter = 0;
  while (fs.existsSync(path.join(targetDir, candidate))) {
    counter += 1;
    candidate = `${stem}-${counter}${extension}`;
  }
  fs.copyFileSync(sourcePath, path.join(targetDir, candidate));
  return candidate;
}

/** Write JSON through a temporary file so a crash cannot leave a half-written file. */
export function writeJsonAtomic(filePath: string, data: unknown): void {
  ensureDir(path.dirname(filePath));
  const tempPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, filePath);
}

export function readJsonIfExists<T>(filePath: string): T | null {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw) as T;
}

/** Recursively list files inside a directory (returns absolute paths). */
export function listFilesRecursive(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

/** Remove a file, ignoring "already gone" errors. */
export function removeFileIfExists(filePath: string): void {
  try {
    fs.rmSync(filePath, { force: true });
  } catch {
    // Best effort: report nothing, the caller only needs the file to be gone.
  }
}

export function fileSize(filePath: string): number {
  try {
    return fs.statSync(filePath).size;
  } catch {
    return 0;
  }
}

/** Convert a file name into a stable, filesystem-safe slug (used for backups). */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function timestampForFileName(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    '-',
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
  ].join('');
}

/**
 * True when `target` is on another drive or network share than `source`, so a copy there
 * survives the loss of the first one.
 */
export function isOtherDrive(
  source: string,
  target: string,
  platform: NodeJS.Platform = process.platform,
): boolean {
  const paths = platform === 'win32' ? path.win32 : path.posix;
  const root = (value: string) => {
    const found = paths.parse(paths.resolve(value)).root.replace(/[\\/]+$/, '');
    return platform === 'win32' ? found.toLowerCase() : found;
  };
  return root(source) !== root(target);
}
