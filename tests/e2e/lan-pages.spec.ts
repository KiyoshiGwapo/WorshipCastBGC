import path from 'node:path';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import type { AppSettings, LiveLoadPayload, LiveSlide } from '../../shared/models';
import { DEFAULT_THEME_SETTINGS } from '../../shared/themes';
import { LiveService } from '../../electron/services/live-service';
import { NetworkServer } from '../../electron/network/server';
import { createTestDatabase, type TestDatabase } from '../helpers/database';

/**
 * The LAN pages, driven in a real browser against the real server.
 *
 * These pages are hand-written HTML/CSS/JS with no build step, so this is the only place
 * where the whole path — page → fetch/WebSocket → session → LiveService → broadcast back →
 * DOM — is exercised together.
 */

const PORT = 39180 + Math.floor(Math.random() * 400);
const PIN = '4821';
const BASE = `http://127.0.0.1:${PORT}`;

let context: TestDatabase;
let live: LiveService;
let server: NetworkServer;

const settings: AppSettings = {
  defaultThemeId: null,
  defaultBibleTranslation: 'KJV',
  projectorDisplayId: null,
  stageDisplayId: null,
  networkEnabled: true,
  networkPort: PORT,
  remotePin: PIN,
  requirePin: true,
  operatorNotes: '',
  showReferences: true,
  logoPath: null,
  slideBackground: { kind: 'theme', value: '', dim: 35 },
  autoSave: true,
};

function slides(): LiveSlide[] {
  const texts = [
    'Amazing grace how sweet the sound',
    'That saved a wretch like me',
    'I once was lost but now am found',
    'Was blind but now I see',
  ];
  return texts.map((text, index) => ({
    id: `e2e-${index}`,
    kind: 'lyrics' as const,
    label: `Verse ${index + 1}`,
    text,
    reference: '',
    imageUrl: null,
    videoUrl: null,
    style: { ...DEFAULT_THEME_SETTINGS },
  }));
}

const payload: LiveLoadPayload = {
  sourceType: 'song',
  sourceId: 1,
  sourceTitle: 'Amazing Grace',
  slides: slides(),
};

test.beforeAll(async () => {
  context = createTestDatabase();
  live = new LiveService({
    getThemeSettings: () => DEFAULT_THEME_SETTINGS,
    mediaUrl: () => null,
    showReferences: () => true,
    stageAlerts: context.database.stageAlerts,
    getBackground: () => null,
    getLogo: () => 'wcmedia://file/logo.png',
  });
  server = new NetworkServer({
    live,
    getSettings: () => settings,
    serverVersion: 'e2e',
    webRoot: path.join(process.cwd(), 'public', 'remote'),
  });
  live.subscribe((state) => server.broadcastLiveState(state));
  live.load(payload);
  const status = await server.start();
  expect(status.error).toBeNull();
});

test.afterAll(async () => {
  await server.stop();
  context.dispose();
});

// Every test starts from the same live state so the order they run in cannot matter.
test.beforeEach(() => {
  live.restore();
  live.load(payload);
});

/** Open a page with a fresh browser context so sessionStorage starts empty. */
async function openPage(
  browser: Browser,
  route: string,
): Promise<{ page: Page; context: BrowserContext }> {
  const browserContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await browserContext.newPage();
  await page.goto(`${BASE}${route}`);
  return { page, context: browserContext };
}

async function unlock(page: Page): Promise<void> {
  await expect(page.locator('#gate')).toBeVisible();
  await page.fill('#gate-pin', PIN);
  await page.click('#gate-submit');
  await expect(page.locator('#gate')).toBeHidden();
}

test('landing page offers the stage and remote links', async ({ browser }) => {
  const { page, context: browserContext } = await openPage(browser, '/');
  await expect(page).toHaveTitle(/WorshipCast/);
  await expect(page.locator('a[href="./stage"]').first()).toBeVisible();
  await expect(page.locator('a[href="./remote"]').first()).toBeVisible();
  await browserContext.close();
});

test('stage monitor asks for the PIN, rejects a wrong one and then follows the live state', async ({
  browser,
}) => {
  const { page, context: browserContext } = await openPage(browser, '/stage');

  await expect(page.locator('#gate')).toBeVisible();
  await page.fill('#gate-pin', '0000');
  await page.click('#gate-submit');
  await expect(page.locator('#gate-message')).toContainText(/not correct/i);
  await expect(page.locator('#gate')).toBeVisible();

  // A retry must not stack handlers: the form still works exactly once.
  await page.fill('#gate-pin', PIN);
  await page.click('#gate-submit');
  await expect(page.locator('#gate')).toBeHidden();

  await expect(page.locator('#source-title')).toHaveText('Amazing Grace');
  await expect(page.locator('#current')).toContainText('Amazing grace how sweet the sound');
  await expect(page.locator('#slide-number')).toHaveText(/1\s*\/\s*4/);
  await expect(page.locator('#next')).toContainText('That saved a wretch like me');

  // Changing the live state from the main process reaches the page over the socket.
  live.next();
  await expect(page.locator('#current')).toContainText('That saved a wretch like me');
  await expect(page.locator('#slide-number')).toHaveText(/2\s*\/\s*4/);

  live.setBlack(true);
  await expect(page.locator('#screen-state')).toBeVisible();

  live.restore();
  live.goTo(3);
  await expect(page.locator('#current')).toContainText('Was blind but now I see');

  await browserContext.close();
});

test('remote control unlocks, advances the stage and blacks the projector', async ({ browser }) => {
  const stage = await openPage(browser, '/stage');
  await unlock(stage.page);

  const remote = await openPage(browser, '/remote');
  await expect(remote.page.locator('#gate')).toBeVisible();
  await remote.page.fill('#gate-pin', PIN);
  await remote.page.click('#gate-submit');
  await expect(remote.page.locator('#gate')).toBeHidden();

  await expect(remote.page.locator('#source-title')).toHaveText('Amazing Grace');
  await expect(remote.page.locator('#current-text')).toContainText('Amazing grace');

  live.goTo(0);
  await expect(remote.page.locator('#current-text')).toContainText('Amazing grace');
  await remote.page.click('#next');
  await expect(remote.page.locator('#current-text')).toContainText('That saved a wretch like me');
  // And the stage monitor followed along.
  await expect(stage.page.locator('#current')).toContainText('That saved a wretch like me');

  await remote.page.click('#black');
  await expect(stage.page.locator('#screen-state')).toBeVisible();
  await remote.page.click('#restore');
  await expect(stage.page.locator('#screen-state')).toBeHidden();

  await remote.page.click('#prev');
  await expect(stage.page.locator('#current')).toContainText('Amazing grace how sweet the sound');

  await remote.context.close();
  await stage.context.close();
});

test('a tab unlocked as a stage monitor must enter the PIN to become a remote', async ({
  browser,
}) => {
  const { page, context: browserContext } = await openPage(browser, '/stage');
  await unlock(page);
  await expect(page.locator('#source-title')).toHaveText('Amazing Grace');

  await page.goto(`${BASE}/remote`);
  await unlock(page);
  await page.click('#next');
  await expect(page.locator('#current-text')).toContainText('That saved a wretch like me');
  await browserContext.close();
});

test('an open page asks for the PIN again after the PIN changes', async ({ browser }) => {
  const { page, context: browserContext } = await openPage(browser, '/stage');
  await unlock(page);
  await expect(page.locator('#source-title')).toHaveText('Amazing Grace');

  try {
    settings.remotePin = '907341';
    await server.restart();
    await expect(page.locator('#gate')).toBeVisible();
    await page.fill('#gate-pin', '907341');
    await page.click('#gate-submit');
    await expect(page.locator('#gate')).toBeHidden();
    live.next();
    await expect(page.locator('#current')).toContainText('That saved a wretch like me');
  } finally {
    settings.remotePin = PIN;
    await server.restart();
    await browserContext.close();
  }
});

test('an open page reconnects without the PIN after the server was away', async ({ browser }) => {
  const { page, context: browserContext } = await openPage(browser, '/stage');
  await unlock(page);
  await expect(page.locator('#source-title')).toHaveText('Amazing Grace');

  await server.stop();
  // Long enough for the page to fail at least one reconnection attempt.
  await page.waitForTimeout(2500);
  await server.start();
  live.next();
  await expect(page.locator('#current')).toContainText('That saved a wretch like me');
  await expect(page.locator('#gate')).toBeHidden();
  await browserContext.close();
});

test('a second tab is asked for the PIN again', async ({ browser }) => {
  const first = await openPage(browser, '/remote');
  await unlock(first.page);
  await first.context.close();

  const second = await openPage(browser, '/remote');
  await expect(second.page.locator('#gate')).toBeVisible();
  await second.context.close();
});

test('every button on a phone-sized remote changes what is on screen', async ({ browser }) => {
  const browserContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await browserContext.newPage();
  await page.goto(`${BASE}/remote`);
  await unlock(page);
  await expect(page.locator('#source-title')).toHaveText('Amazing Grace');
  await expect(page.locator('#logo')).toBeEnabled();

  const press = async (selector: string, expected: Record<string, unknown>) => {
    await page.click(selector);
    await expect.poll(() => live.getState()).toMatchObject(expected);
  };
  await press('#next', { index: 1 });
  await press('#prev', { index: 0 });
  await press('#black', { isBlack: true });
  await press('#clear', { isClear: true });
  await press('#restore', { isBlack: false, isClear: false });
  await press('#logo', { showLogo: true });
  await press('#logo', { showLogo: false });
  await press('.remote-slide-item[data-index="2"]', { index: 2 });
  await press('#stop', { isLive: false });

  await browserContext.close();
});
