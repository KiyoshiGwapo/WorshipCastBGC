import { afterEach, describe, expect, it, vi } from 'vitest';

const electronApp = vi.hoisted(() => ({ isPackaged: false }));
vi.mock('electron', () => ({ app: electronApp, session: {}, shell: {} }));

import { devServerUrl, isDevelopment } from '../../electron/main/security';

afterEach(() => {
  electronApp.isPackaged = false;
  vi.unstubAllEnvs();
});

describe('development server', () => {
  it('is not used by the built app, or another project could appear in our window', () => {
    vi.stubEnv('NODE_ENV', undefined);
    expect(isDevelopment()).toBe(false);
  });

  it('is used by "npm run dev"', () => {
    vi.stubEnv('NODE_ENV', 'development');
    expect(isDevelopment()).toBe(true);
  });

  it('is never used by an installed app', () => {
    vi.stubEnv('NODE_ENV', 'development');
    electronApp.isPackaged = true;
    expect(isDevelopment()).toBe(false);
  });

  it('does not use the port every other Vite project uses', () => {
    vi.stubEnv('WC_DEV_SERVER_PORT', undefined);
    expect(devServerUrl()).toBe('http://127.0.0.1:5623');
  });
});
