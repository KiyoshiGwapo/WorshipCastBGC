import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end coverage for the LAN pages.
 *
 * The test starts the real `NetworkServer` in-process (see tests/e2e/lan-pages.spec.ts),
 * so no dev server or Electron window is needed. Chromium must be installed once:
 *
 *   npx playwright install chromium
 */
export default defineConfig({
  testDir: './tests/e2e',
  outputDir: './Temporary Folders/test-results',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    ...devices['Desktop Chrome'],
    // The tunnel/CI may not have a GPU; force the software path.
    launchOptions: { args: ['--disable-gpu'] },
  },
});
