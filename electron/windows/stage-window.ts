import { BrowserWindow } from 'electron';
import { createSecureWindow, loadRendererRoute } from './base-window';

/**
 * Optional in-app confidence monitor for the operator computer.
 * The same view is also served over the local network at http://<ip>:5588/stage.
 */
export function createStageWindow(): BrowserWindow {
  const window = createSecureWindow({
    width: 1100,
    height: 720,
    minWidth: 640,
    minHeight: 480,
    backgroundColor: '#020617',
    title: 'WorshipCastBGC — Stage Monitor',
  });

  window.once('ready-to-show', () => window.show());
  void loadRendererRoute(window, '/stage');
  return window;
}
