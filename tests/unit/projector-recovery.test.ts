/* eslint-disable @typescript-eslint/no-explicit-any -- stand-ins for Electron objects */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IPC_EVENTS } from '../../shared/channels';
import { RestartLimiter } from '../../electron/main/restart-limiter';
import { WindowManager } from '../../electron/main/window-manager';

const created = vi.hoisted(() => ({ operator: [] as any[], projector: [] as any[] }));

vi.mock('electron', () => ({ BrowserWindow: class {} }));

async function fakeWindow() {
  const { EventEmitter } = await import('node:events');
  return () => {
    let destroyed = false;
    const window: any = new EventEmitter();
    window.webContents = Object.assign(new EventEmitter(), { send: vi.fn(), reload: vi.fn() });
    window.isDestroyed = () => destroyed;
    window.destroy = vi.fn(() => {
      destroyed = true;
      window.emit('closed');
    });
    window.close = vi.fn(() => window.destroy());
    window.showInactive = vi.fn();
    window.focus = vi.fn();
    return window;
  };
}

vi.mock('../../electron/windows/operator-window', async () => {
  const make = await fakeWindow();
  return {
    createOperatorWindow: () => created.operator[created.operator.push(make()) - 1],
  };
});
vi.mock('../../electron/windows/projector-window', async () => {
  const make = await fakeWindow();
  return {
    createProjectorWindow: () => created.projector[created.projector.push(make()) - 1],
  };
});
vi.mock('../../electron/windows/stage-window', () => ({ createStageWindow: vi.fn() }));

const onOperatorClosed = vi.fn();
const onSessionEnd = vi.fn();
let time = 0;

function createManager() {
  const manager = new WindowManager({
    displays: {
      resolveProjectorDisplay: () => ({
        display: { id: 2, label: 'Projector' },
        electronDisplay: {},
        fallback: false,
      }),
      list: () => [],
    } as any,
    getSettings: () => ({ projectorDisplayId: 2 }) as any,
    getLiveState: () => ({}) as any,
    saveProjectorDisplay: () => {},
    onOperatorClosed,
    onSessionEnd,
    now: () => time,
  });
  manager.createOperatorWindow();
  return manager;
}

async function crash(window: any, reason = 'crashed') {
  window.webContents.emit('render-process-gone', {}, { reason });
  await new Promise((resolve) => setImmediate(resolve));
}

const sentToOperator = (channel: string) =>
  created.operator[0].webContents.send.mock.calls.filter((call: any[]) => call[0] === channel);

beforeEach(() => {
  created.operator.length = 0;
  created.projector.length = 0;
  time = 0;
  vi.clearAllMocks();
});

describe('RestartLimiter', () => {
  it('allows three restarts in a minute, then more once they age out', () => {
    let now = 0;
    const limiter = new RestartLimiter(3, 60_000, () => now);
    expect([1, 2, 3, 4].map(() => limiter.tryAcquire())).toEqual([true, true, true, false]);
    now = 60_000;
    expect(limiter.tryAcquire()).toBe(true);
  });

  it('starts a fresh count after reset', () => {
    const limiter = new RestartLimiter(1, 60_000, () => 0);
    limiter.tryAcquire();
    limiter.reset();
    expect(limiter.tryAcquire()).toBe(true);
  });
});

describe('projector crash recovery', () => {
  it('destroys the dead window and opens a new one', async () => {
    const manager = createManager();
    manager.openProjector();
    await crash(created.projector[0]);
    expect(created.projector).toHaveLength(2);
    expect(created.projector[0].destroy).toHaveBeenCalled();
    expect(created.projector[0].close).not.toHaveBeenCalled();
    expect(manager.getProjectorStatus()).toMatchObject({ open: true, displayId: 2 });
  });

  it('ignores a clean exit and events from an old window', async () => {
    const manager = createManager();
    manager.openProjector();
    await crash(created.projector[0], 'clean-exit');
    expect(created.projector).toHaveLength(1);
    await crash(created.projector[0]);
    await crash(created.projector[0]);
    created.projector[0].emit('closed');
    expect(created.projector).toHaveLength(2);
    expect(manager.getProjectorStatus().open).toBe(true);
  });

  it('does not reopen a projector the operator has just turned off', async () => {
    const manager = createManager();
    manager.openProjector();
    created.projector[0].webContents.emit('render-process-gone', {}, { reason: 'crashed' });
    manager.closeProjector();
    await new Promise((resolve) => setImmediate(resolve));
    expect(created.projector).toHaveLength(1);
    expect(manager.getProjectorStatus().open).toBe(false);
  });

  it('gives up after three reopens and tells the operator', async () => {
    const manager = createManager();
    manager.openProjector();
    for (let index = 0; index < 4; index += 1) await crash(created.projector[index]);
    expect(created.projector).toHaveLength(4);
    expect(created.projector[3].destroy).toHaveBeenCalled();
    const status = manager.getProjectorStatus();
    expect(status.open).toBe(false);
    expect(status.error).toContain('Turn on projector');
    expect(sentToOperator(IPC_EVENTS.appError)).toEqual([[IPC_EVENTS.appError, status.error]]);
  });

  it('starts a fresh count when the operator turns the projector on', async () => {
    const manager = createManager();
    manager.openProjector();
    for (let index = 0; index < 4; index += 1) await crash(created.projector[index]);
    manager.toggleProjector();
    await crash(created.projector[4]);
    expect(created.projector).toHaveLength(6);
    expect(manager.getProjectorStatus().open).toBe(true);
  });
});

describe('operator window', () => {
  it('is reloaded after a crash, at most three times a minute', async () => {
    const manager = createManager();
    manager.openProjector();
    const operator = created.operator[0];
    for (let index = 0; index < 5; index += 1) await crash(operator);
    expect(operator.webContents.reload).toHaveBeenCalledTimes(3);
    expect(created.projector).toHaveLength(1);
    expect(created.projector[0].destroy).not.toHaveBeenCalled();
    time = 60_000;
    await crash(operator);
    expect(operator.webContents.reload).toHaveBeenCalledTimes(4);
  });

  it('reports being closed and a Windows session ending', () => {
    createManager();
    created.operator[0].emit('session-end');
    expect(onSessionEnd).toHaveBeenCalledTimes(1);
    created.operator[0].emit('closed');
    expect(onOperatorClosed).toHaveBeenCalledTimes(1);
  });

  it('does not report a close while the app disposes its windows', () => {
    createManager().dispose();
    expect(onOperatorClosed).not.toHaveBeenCalled();
  });
});
