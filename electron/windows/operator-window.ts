import { BrowserWindow } from 'electron';
import { createSecureWindow, loadRendererRoute } from './base-window';

/**
 * The main operator workspace: sidebar, module workspace and live preview panel.
 * This is the only window the volunteer interacts with during a service.
 */
export function createOperatorWindow(): BrowserWindow {
  const window = createSecureWindow({
    width: 1440,
    height: 900,
    minWidth: 1180,
    minHeight: 720,
    title: 'WorshipCastBGC',
    backgroundColor: '#05080f',
    webPreferences: { spellcheck: false },
  });

  window.once('ready-to-show', () => {
    window.show();
    window.focus();
  });

  void loadRendererRoute(window, '/dashboard');
  return window;
}
