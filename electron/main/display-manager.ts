import { screen, type Display } from 'electron';
import type { DisplayInfo } from '../../shared/models';
import { createLogger } from '../utils/logger';

const log = createLogger('displays');

export interface ResolvedProjectorDisplay {
  /** The display chosen for the projector, or null when none is available. */
  display: DisplayInfo | null;
  /** True when the projector has to be shown windowed (single-monitor laptop). */
  fallback: boolean;
  /** Real Electron display object, kept so the projector window can be positioned. */
  electronDisplay: Display | null;
}

/**
 * Wraps Electron's `screen` API so the rest of the app deals only with plain
 * `DisplayInfo` data. Every call is defensive: monitors can disappear at any time,
 * and a service must never crash because a cable was unplugged.
 */
export class DisplayManager {
  list(): DisplayInfo[] {
    try {
      const primaryId = screen.getPrimaryDisplay().id;
      return screen
        .getAllDisplays()
        .map((display, index) => toDisplayInfo(display, index, primaryId));
    } catch (error) {
      log.error('Could not enumerate displays', error);
      return [];
    }
  }

  primary(): DisplayInfo | null {
    try {
      const primary = screen.getPrimaryDisplay();
      const list = this.list();
      return list.find((display) => display.id === primary.id) ?? list[0] ?? null;
    } catch {
      return null;
    }
  }

  /**
   * Choose where to project.
   *
   * 1. The display saved in settings, when it is still connected.
   * 2. The first non-primary display (a projector is almost always secondary).
   * 3. Null, which makes the projector open as a windowed preview.
   */
  resolveProjectorDisplay(requestedId: number | null): ResolvedProjectorDisplay {
    const displays = this.list();
    if (displays.length === 0) {
      return { display: null, fallback: true, electronDisplay: null };
    }

    let chosen: DisplayInfo | undefined;
    if (requestedId !== null) {
      chosen = displays.find((display) => display.id === requestedId);
    }
    if (!chosen) {
      chosen = displays.find((display) => !display.isPrimary);
    }

    if (!chosen) {
      // Only one monitor: project into a windowed preview instead.
      return { display: null, fallback: true, electronDisplay: null };
    }

    const electronDisplay = this.findElectronDisplay(chosen.id);
    return { display: chosen, fallback: false, electronDisplay };
  }

  findElectronDisplay(id: number): Display | null {
    try {
      return screen.getAllDisplays().find((display) => display.id === id) ?? null;
    } catch {
      return null;
    }
  }

  /** Best guess for a sensible default window position on a secondary display. */
  defaultStageDisplayId(): number | null {
    const displays = this.list();
    const secondary = displays.find((display) => !display.isPrimary);
    return secondary?.id ?? displays[0]?.id ?? null;
  }
}

function toDisplayInfo(display: Display, index: number, primaryId: number): DisplayInfo {
  const isPrimary = display.id === primaryId;
  return {
    id: display.id,
    label: `Display ${index + 1}${isPrimary ? ' (Primary)' : ''} — ${display.size.width}×${display.size.height}`,
    width: display.size.width,
    height: display.size.height,
    scaleFactor: display.scaleFactor,
    isPrimary,
    isProjector: !isPrimary,
    bounds: {
      x: display.bounds.x,
      y: display.bounds.y,
      width: display.bounds.width,
      height: display.bounds.height,
    },
  };
}
