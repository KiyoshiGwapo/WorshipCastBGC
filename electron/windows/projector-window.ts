import { BrowserWindow, type Display } from 'electron';
import { createSecureWindow, loadRendererRoute } from './base-window';

export interface ProjectorTarget {
  electronDisplay: Display | null;
  /** True when no secondary display exists and a windowed preview is used. */
  fallback: boolean;
}

/**
 * The congregation-facing output.
 *
 * With a second monitor the window is borderless and covers that display exactly.
 * On a single-monitor laptop it opens as a smaller windowed preview so the operator
 * can still see what the room would see.
 */
export function createProjectorWindow(target: ProjectorTarget): BrowserWindow {
  if (target.electronDisplay && !target.fallback) {
    const bounds = target.electronDisplay.bounds;
    const window = createSecureWindow({
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      frame: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      backgroundColor: '#000000',
      title: 'WorshipCastBGC Projector Output',
    });

    window.once('ready-to-show', () => {
      // Re-apply bounds: Windows sometimes nudges the window while it is created.
      window.setBounds(bounds);
      window.showInactive();
    });

    void loadRendererRoute(window, '/projector');
    return window;
  }

  const window = createSecureWindow({
    width: 960,
    height: 540,
    minWidth: 640,
    minHeight: 360,
    backgroundColor: '#000000',
    title: 'WorshipCastBGC — Projector Preview (single monitor)',
  });

  window.once('ready-to-show', () => {
    window.show();
  });

  void loadRendererRoute(window, '/projector');
  return window;
}
