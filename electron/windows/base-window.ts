import { app, BrowserWindow, type BrowserWindowConstructorOptions } from 'electron';
import path from 'node:path';
import { hardenWindow, devServerUrl, isDevelopment } from '../main/security';

/**
 * Shared BrowserWindow setup for every window in the application.
 *
 * Security defaults are applied here exactly once so no window can accidentally be
 * created with Node.js access enabled.
 */

export function preloadScriptPath(): string {
  // Compiled layout: out/electron/{main,preload,windows}/…  → ../preload/index.js
  return path.join(__dirname, '..', 'preload', 'index.js');
}

export function secureWebPreferences(
  overrides: BrowserWindowConstructorOptions['webPreferences'] = {},
): BrowserWindowConstructorOptions['webPreferences'] {
  return {
    preload: preloadScriptPath(),
    nodeIntegration: false,
    nodeIntegrationInWorker: false,
    nodeIntegrationInSubFrames: false,
    contextIsolation: true,
    sandbox: true,
    webSecurity: true,
    allowRunningInsecureContent: false,
    spellcheck: false,
    devTools: isDevelopment(),
    ...overrides,
  };
}

/** Load a hash route from the renderer bundle (dev server or packaged files). */
export async function loadRendererRoute(window: BrowserWindow, route: string): Promise<void> {
  if (isDevelopment()) {
    await window.loadURL(`${devServerUrl()}/#${route}`);
    return;
  }
  await window.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'), { hash: route });
}

/** Create a window with the project's secure defaults and navigation guards. */
export function createSecureWindow(options: BrowserWindowConstructorOptions): BrowserWindow {
  const window = new BrowserWindow({
    show: false,
    backgroundColor: '#05080f',
    autoHideMenuBar: true,
    ...options,
    webPreferences: secureWebPreferences(options.webPreferences),
  });
  window.setMenuBarVisibility(false);
  hardenWindow(window);
  return window;
}
