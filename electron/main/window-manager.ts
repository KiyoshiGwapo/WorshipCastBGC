import { BrowserWindow } from 'electron';
import type { AppSettings, LiveState, ProjectorStatus } from '../../shared/models';
import { IPC_EVENTS } from '../../shared/channels';
import { createLogger } from '../utils/logger';
import type { DisplayManager } from './display-manager';
import { RestartLimiter } from './restart-limiter';
import { createOperatorWindow } from '../windows/operator-window';
import { createProjectorWindow } from '../windows/projector-window';
import { createStageWindow } from '../windows/stage-window';

const log = createLogger('windows');

const PROJECTOR_CRASH_MESSAGE =
  'The projector screen stopped working and was turned off. Press "Turn on projector" to try again.';

export interface WindowManagerDependencies {
  displays: DisplayManager;
  getSettings: () => AppSettings;
  getLiveState: () => LiveState;
  saveProjectorDisplay: (displayId: number | null) => void;
  /** The operator closed the controls window. */
  onOperatorClosed: () => void;
  /** Windows is shutting down or logging off. */
  onSessionEnd: () => void;
  /** Clock for the crash limits; replaced in tests. */
  now?: () => number;
}

/**
 * Owns every BrowserWindow and the projector's connection to a physical display.
 *
 * Windows are never created directly anywhere else, which keeps window lifetime,
 * display fallbacks and IPC broadcasting in one understandable place.
 */
export class WindowManager {
  private operatorWindow: BrowserWindow | null = null;
  private projectorWindow: BrowserWindow | null = null;
  private stageWindow: BrowserWindow | null = null;
  private projectorStatus: ProjectorStatus = {
    open: false,
    displayId: null,
    displayLabel: null,
    fallback: false,
    fullscreen: false,
    error: null,
  };
  private readonly statusListeners = new Set<(status: ProjectorStatus) => void>();

  private readonly projectorRestarts: RestartLimiter;
  private readonly operatorRestarts: RestartLimiter;

  constructor(private readonly deps: WindowManagerDependencies) {
    this.projectorRestarts = new RestartLimiter(3, 60_000, deps.now);
    this.operatorRestarts = new RestartLimiter(3, 60_000, deps.now);
  }

  /* ---------------------------------------------------------------------- */
  /* Operator window                                                         */
  /* ---------------------------------------------------------------------- */

  createOperatorWindow(): BrowserWindow {
    if (this.operatorWindow && !this.operatorWindow.isDestroyed()) {
      this.operatorWindow.focus();
      return this.operatorWindow;
    }
    const window = createOperatorWindow();
    this.operatorWindow = window;
    window.on('closed', () => {
      this.operatorWindow = null;
      this.deps.onOperatorClosed();
    });
    window.on('session-end', () => this.deps.onSessionEnd());
    window.webContents.on('render-process-gone', (_event, details) => {
      if (details.reason === 'clean-exit') return;
      // Deferred: acting on a window from inside its own crash event is not safe.
      setImmediate(() => this.reloadOperator(window));
    });
    return window;
  }

  getOperatorWindow(): BrowserWindow | null {
    return this.operatorWindow && !this.operatorWindow.isDestroyed() ? this.operatorWindow : null;
  }

  /* ---------------------------------------------------------------------- */
  /* Projector                                                               */
  /* ---------------------------------------------------------------------- */

  /** Opened by the operator, which also starts a fresh crash count. */
  openProjector(): ProjectorStatus {
    this.projectorRestarts.reset();
    return this.showProjector();
  }

  private showProjector(): ProjectorStatus {
    if (this.projectorWindow && !this.projectorWindow.isDestroyed()) {
      this.projectorWindow.showInactive();
      return this.projectorStatus;
    }

    const settings = this.deps.getSettings();
    const resolved = this.deps.displays.resolveProjectorDisplay(settings.projectorDisplayId);

    try {
      const window = createProjectorWindow({
        electronDisplay: resolved.electronDisplay,
        fallback: resolved.fallback,
      });
      this.projectorWindow = window;

      window.webContents.on('render-process-gone', (_event, details) => {
        if (details.reason === 'clean-exit') return;
        setImmediate(() => this.recoverProjector(window, details.reason));
      });

      window.on('closed', () => {
        this.projectorWindow = null;
        this.updateProjectorStatus({
          open: false,
          displayId: null,
          displayLabel: null,
          fallback: false,
          fullscreen: false,
          error: null,
        });
      });

      this.updateProjectorStatus({
        open: true,
        displayId: resolved.display?.id ?? null,
        displayLabel: resolved.display?.label ?? 'Windowed preview (no second monitor)',
        fallback: resolved.fallback,
        fullscreen: !resolved.fallback,
        error: null,
      });
      log.info(
        resolved.fallback
          ? 'Projector opened as a windowed preview (no external display detected)'
          : `Projector opened on ${resolved.display?.label}`,
      );
    } catch (error) {
      log.error('Failed to open the projector window', error);
      this.updateProjectorStatus({
        open: false,
        displayId: null,
        displayLabel: null,
        fallback: false,
        fullscreen: false,
        error: 'The projector output could not be opened. Check the connected displays.',
      });
    }

    return this.projectorStatus;
  }

  closeProjector(): ProjectorStatus {
    if (this.projectorWindow && !this.projectorWindow.isDestroyed()) {
      this.projectorWindow.removeAllListeners('closed');
      this.projectorWindow.close();
    }
    this.projectorWindow = null;
    this.updateProjectorStatus({
      open: false,
      displayId: null,
      displayLabel: null,
      fallback: false,
      fullscreen: false,
      error: null,
    });
    return this.projectorStatus;
  }

  toggleProjector(): ProjectorStatus {
    if (this.projectorStatus.open) return this.closeProjector();
    return this.openProjector();
  }

  /** Move a running projector to another display, keeping the current slide. */
  setProjectorDisplay(displayId: number | null): ProjectorStatus {
    this.deps.saveProjectorDisplay(displayId);
    if (!this.projectorStatus.open) return this.projectorStatus;
    // Reopening is instant because the slide content comes from LiveService, not
    // from the window, so nothing is lost.
    this.closeProjector();
    return this.openProjector();
  }

  getProjectorStatus(): ProjectorStatus {
    return this.projectorStatus;
  }

  onProjectorStatusChange(listener: (status: ProjectorStatus) => void): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  /* ---------------------------------------------------------------------- */
  /* Crash recovery                                                          */
  /* ---------------------------------------------------------------------- */

  private recoverProjector(dead: BrowserWindow, reason: string): void {
    // Already closed or replaced: nothing to bring back.
    if (dead !== this.projectorWindow) return;
    log.error(`The projector window crashed (${reason})`);
    dead.removeAllListeners('closed');
    // destroy(), because a dead renderer cannot answer close().
    if (!dead.isDestroyed()) dead.destroy();
    this.projectorWindow = null;

    if (this.projectorRestarts.tryAcquire()) {
      // The slide comes from LiveService, so the new window shows it again.
      this.showProjector();
    } else {
      log.error('The projector keeps crashing; leaving it off');
      this.updateProjectorStatus({
        open: false,
        displayId: null,
        displayLabel: null,
        fallback: false,
        fullscreen: false,
        error: PROJECTOR_CRASH_MESSAGE,
      });
    }

    if (this.projectorStatus.error) {
      this.sendToOperator(IPC_EVENTS.appError, this.projectorStatus.error);
    }
  }

  private reloadOperator(dead: BrowserWindow): void {
    if (dead !== this.operatorWindow || dead.isDestroyed()) return;
    if (!this.operatorRestarts.tryAcquire()) {
      log.error('The operator window keeps crashing; not reloading it again');
      return;
    }
    log.warn('Reloading the operator window after a crash');
    dead.webContents.reload();
  }

  /* ---------------------------------------------------------------------- */
  /* Stage monitor window                                                    */
  /* ---------------------------------------------------------------------- */

  openStageWindow(): void {
    if (this.stageWindow && !this.stageWindow.isDestroyed()) {
      this.stageWindow.focus();
      return;
    }
    const window = createStageWindow();
    this.stageWindow = window;
    window.on('closed', () => {
      this.stageWindow = null;
    });
  }

  closeStageWindow(): void {
    if (this.stageWindow && !this.stageWindow.isDestroyed()) {
      this.stageWindow.removeAllListeners('closed');
      this.stageWindow.close();
    }
    this.stageWindow = null;
  }

  isStageWindowOpen(): boolean {
    return Boolean(this.stageWindow && !this.stageWindow.isDestroyed());
  }

  /* ---------------------------------------------------------------------- */
  /* Display changes                                                         */
  /* ---------------------------------------------------------------------- */

  /**
   * Called when a monitor is plugged in or unplugged.
   *
   * The slide never changes: only the projector window is re-created on the best
   * available display, which is what operators expect mid-service.
   */
  handleDisplaysChanged(): void {
    if (!this.projectorStatus.open) {
      this.broadcast(IPC_EVENTS.displaysChanged, this.deps.displays.list());
      return;
    }

    const resolved = this.deps.displays.resolveProjectorDisplay(
      this.deps.getSettings().projectorDisplayId,
    );
    const stillConnected =
      this.projectorStatus.displayId === null
        ? resolved.fallback
        : resolved.display?.id === this.projectorStatus.displayId;

    if (stillConnected) {
      this.broadcast(IPC_EVENTS.displaysChanged, this.deps.displays.list());
      return;
    }

    log.warn('The projector display changed; moving the projector output');
    this.closeProjector();
    this.showProjector();
    this.broadcast(IPC_EVENTS.displaysChanged, this.deps.displays.list());

    if (this.projectorStatus.error) {
      this.sendToOperator(IPC_EVENTS.appError, this.projectorStatus.error);
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Broadcasting                                                            */
  /* ---------------------------------------------------------------------- */

  allWindows(): BrowserWindow[] {
    return [this.operatorWindow, this.projectorWindow, this.stageWindow].filter(
      (window): window is BrowserWindow => Boolean(window && !window.isDestroyed()),
    );
  }

  broadcast(channel: string, payload: unknown): void {
    for (const window of this.allWindows()) {
      try {
        window.webContents.send(channel, payload);
      } catch (error) {
        log.warn(`Could not broadcast ${channel}`, error);
      }
    }
  }

  sendToOperator(channel: string, payload: unknown): void {
    const window = this.getOperatorWindow();
    if (!window) return;
    try {
      window.webContents.send(channel, payload);
    } catch (error) {
      log.warn(`Could not send ${channel} to the operator window`, error);
    }
  }

  broadcastLiveState(state: LiveState): void {
    this.broadcast(IPC_EVENTS.liveState, state);
  }

  dispose(): void {
    this.statusListeners.clear();
    for (const window of this.allWindows()) {
      window.removeAllListeners();
      window.destroy();
    }
    this.operatorWindow = null;
    this.projectorWindow = null;
    this.stageWindow = null;
  }

  private updateProjectorStatus(status: ProjectorStatus): void {
    this.projectorStatus = status;
    this.sendToOperator(IPC_EVENTS.projectorStatus, status);
    for (const listener of this.statusListeners) {
      try {
        listener(status);
      } catch (error) {
        log.warn('A projector status listener failed', error);
      }
    }
  }
}
