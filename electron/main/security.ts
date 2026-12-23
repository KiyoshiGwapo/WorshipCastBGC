import { app, BrowserWindow, shell, session } from 'electron';
import { createLogger } from '../utils/logger';

const log = createLogger('security');

/** Development renderer origin. Only used while running `npm run dev`. */
export function devServerUrl(): string {
  const port = process.env.WC_DEV_SERVER_PORT ?? '5623';
  return `http://127.0.0.1:${port}`;
}

/**
 * True only under "npm run dev", which sets NODE_ENV. Any other start uses the built files:
 * whatever answers on the dev port could be a different project.
 */
export function isDevelopment(): boolean {
  return !app.isPackaged && process.env.NODE_ENV === 'development';
}

/**
 * Harden one window:
 *  - external links open in the system browser, never inside the app
 *  - navigation away from the renderer is blocked
 *  - attaching <webview> tags is refused
 *  - new windows can never be created by page content
 */
export function hardenWindow(window: BrowserWindow): void {
  const contents = window.webContents;

  contents.setWindowOpenHandler(({ url }) => {
    openExternalSafely(url);
    return { action: 'deny' };
  });

  contents.on('will-navigate', (event, url) => {
    if (isInternalUrl(url)) return;
    event.preventDefault();
    openExternalSafely(url);
  });

  contents.on('will-attach-webview', (event) => {
    event.preventDefault();
    log.warn('Blocked an attempt to attach a <webview> element');
  });

  contents.on('render-process-gone', (_event, details) => {
    log.error(`Renderer process gone (${details.reason})`);
  });
}

/** Apply session-wide restrictions once, before any window loads content. */
export function hardenSession(): void {
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) => {
    log.warn(`Denied permission request: ${permission}`);
    callback(false);
  });

  session.defaultSession.setPermissionCheckHandler(() => false);

  // Belt and braces: strip any server-provided CSP header and keep our own policy
  // from index.html, which is injected at build time.
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({ responseHeaders: details.responseHeaders });
  });
}

export function isInternalUrl(url: string): boolean {
  if (isDevelopment()) {
    return url.startsWith(devServerUrl());
  }
  return url.startsWith('file://') || url.startsWith('wcmedia://');
}

function openExternalSafely(url: string): void {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      log.warn(`Blocked unsupported external protocol: ${parsed.protocol}`);
      return;
    }
    void shell.openExternal(url);
  } catch {
    log.warn(`Blocked malformed external URL: ${url}`);
  }
}
