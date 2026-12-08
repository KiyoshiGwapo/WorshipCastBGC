import { net, protocol } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { mimeTypeForFile, type MediaService } from '../services/media-service';
import { isPathInside } from '../utils/files';
import { createLogger } from '../utils/logger';

const log = createLogger('media-protocol');

export const MEDIA_SCHEME = 'wcmedia';

/**
 * Register the privileged scheme. Must run before `app.whenReady()`.
 *
 * `wcmedia://file/<name>` gives the renderer a stable URL for managed media that
 * works identically in development (http) and production (file://), without ever
 * exposing a raw filesystem path or Node.js to the page.
 */
export function registerMediaSchemePrivileges(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: MEDIA_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        stream: true,
        corsEnabled: true,
      },
    },
  ]);
}

/** Serve files from the managed media folder only. */
export function registerMediaProtocol(media: MediaService): void {
  protocol.handle(MEDIA_SCHEME, async (request) => {
    try {
      const url = new URL(request.url);
      const rawName = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
      if (rawName.length === 0) {
        return new Response('Missing media file name', { status: 400 });
      }

      const absolutePath = path.resolve(media.directory, rawName);
      if (!isPathInside(media.directory, absolutePath) || !fs.existsSync(absolutePath)) {
        return new Response('Media file not found', { status: 404 });
      }

      const response = await net.fetch(pathToFileURL(absolutePath).toString());
      const headers = new Headers(response.headers);
      headers.set('Content-Type', mimeTypeForFile(absolutePath));
      headers.set('Cache-Control', 'no-cache');
      // The response body is streamed, so large videos do not load into memory.
      return new Response(response.body, { status: response.status, headers });
    } catch (error) {
      log.error('Failed to serve a media file', error);
      return new Response('Media could not be read', { status: 500 });
    }
  });
}
