/* eslint-disable @typescript-eslint/no-explicit-any -- stand-ins for Electron objects */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerAppLifecycle } from '../../electron/main/app-lifecycle';
import { createShutdown } from '../../electron/main/shutdown';

const electron = vi.hoisted(() => ({
  handlers: new Map<string, (...args: any[]) => void>(),
  exit: vi.fn(),
}));

vi.mock('electron', () => ({
  app: {
    on: (name: string, handler: (...args: any[]) => void) => electron.handlers.set(name, handler),
    exit: electron.exit,
    quit: vi.fn(),
  },
  BrowserWindow: class {},
  dialog: {},
}));

beforeEach(() => vi.clearAllMocks());

describe('quitting', () => {
  it('runs shutdown once and holds every quit request until it has finished', async () => {
    let finish: () => void = () => {};
    const shutdown = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    registerAppLifecycle({ windows: {} as any, shutdown });
    const quit = () => {
      const event = { preventDefault: vi.fn() };
      electron.handlers.get('before-quit')?.(event);
      return event;
    };

    // Closing the operator window can ask to quit twice in a row.
    expect(quit().preventDefault).toHaveBeenCalled();
    expect(quit().preventDefault).toHaveBeenCalled();
    expect(shutdown).toHaveBeenCalledTimes(1);
    expect(electron.exit).not.toHaveBeenCalled();

    finish();
    await vi.waitFor(() => expect(electron.exit).toHaveBeenCalledWith(0));
  });
});

describe('shutdown', () => {
  function setup(stop: () => Promise<void>) {
    const order: string[] = [];
    const shutdown = createShutdown({
      releaseDisplayAwake: () => order.push('awake'),
      network: {
        stop: () => {
          order.push('network');
          return stop();
        },
      },
      backup: { createAutomaticBackup: () => order.push('backup') },
      database: { close: () => order.push('close') },
    });
    return { order, shutdown };
  }

  it('backs up after the network stops and before the database closes', async () => {
    const { order, shutdown } = setup(() => Promise.resolve());
    await shutdown();
    await shutdown();
    expect(order).toEqual(['awake', 'network', 'backup', 'close']);
  });

  it('still backs up and closes the database when the network fails to stop', async () => {
    const { order, shutdown } = setup(() => Promise.reject(new Error('port')));
    await expect(shutdown()).rejects.toThrow('port');
    expect(order).toEqual(['awake', 'network', 'backup', 'close']);
  });
});
