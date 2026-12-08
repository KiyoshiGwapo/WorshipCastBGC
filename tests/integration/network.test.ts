import path from 'node:path';
import WebSocket from 'ws';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AppSettings, LiveLoadPayload, LiveSlide, LiveState } from '../../shared/models';
import { DEFAULT_THEME_SETTINGS } from '../../shared/themes';
import { LiveService } from '../../electron/services/live-service';
import { NetworkServer } from '../../electron/network/server';
import { createTestDatabase, type TestDatabase } from '../helpers/database';

const PORT = 39000 + Math.floor(Math.random() * 900);
const WEB_ROOT = path.join(process.cwd(), 'public', 'remote');
const PIN = '4821';

let context: TestDatabase;
let live: LiveService;
let server: NetworkServer;
let baseUrl: string;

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
  autoSave: true,
};

function slides(count = 3): LiveSlide[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `s-${index}`,
    kind: 'text' as const,
    label: `Slide ${index + 1}`,
    text: `Text ${index + 1}`,
    reference: '',
    imageUrl: null,
    videoUrl: null,
    style: { ...DEFAULT_THEME_SETTINGS },
  }));
}

function payload(): LiveLoadPayload {
  return { sourceType: 'song', sourceId: 1, sourceTitle: 'Network Song', slides: slides() };
}

function origin(): string {
  return `http://127.0.0.1:${PORT}`;
}

async function signIn(pin = PIN): Promise<string> {
  const response = await fetch(`${baseUrl}/api/session`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: origin() },
    body: JSON.stringify({ pin }),
  });
  expect(response.status).toBe(200);
  const body = (await response.json()) as { token: string };
  return body.token;
}

interface SocketClient {
  socket: WebSocket;
  /** Wait for the next message (the server sends `welcome` immediately on connect). */
  next: () => Promise<Record<string, unknown>>;
}

/**
 * Messages are queued from the moment the socket opens, so the fast `welcome` frame
 * cannot be missed between opening the socket and awaiting the first message.
 */
function connectSocket(params: { role: 'stage' | 'remote'; token: string }): Promise<SocketClient> {
  const url = `${baseUrl.replace('http', 'ws')}/ws?role=${params.role}&token=${params.token}`;
  const socket = new WebSocket(url);
  const queue: Record<string, unknown>[] = [];
  const waiters: Array<(message: Record<string, unknown>) => void> = [];

  socket.on('message', (raw) => {
    const message = JSON.parse(raw.toString()) as Record<string, unknown>;
    const waiter = waiters.shift();
    if (waiter) waiter(message);
    else queue.push(message);
  });

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('WebSocket did not open')), 5000);
    socket.once('open', () => {
      clearTimeout(timer);
      resolve({
        socket,
        next: () =>
          new Promise((resolveMessage, rejectMessage) => {
            const queued = queue.shift();
            if (queued) {
              resolveMessage(queued);
              return;
            }
            const timeout = setTimeout(
              () => rejectMessage(new Error('Timed out waiting for a message')),
              5000,
            );
            waiters.push((message) => {
              clearTimeout(timeout);
              resolveMessage(message);
            });
          }),
      });
    });
    socket.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

beforeAll(async () => {
  context = createTestDatabase();
  live = new LiveService({
    getThemeSettings: () => DEFAULT_THEME_SETTINGS,
    mediaUrl: () => null,
    showReferences: () => true,
    stageAlerts: context.database.stageAlerts,
  });
  server = new NetworkServer({
    live,
    getSettings: () => settings,
    serverVersion: '0.1.0-test',
    webRoot: WEB_ROOT,
  });
  // The same wiring electron/main/index.ts performs: every live change is pushed to
  // the projector, the stage monitor and the remote control at once.
  live.subscribe((state) => server.broadcastLiveState(state));
  const status = await server.start();
  baseUrl = `http://127.0.0.1:${PORT}`;
  expect(status.running).toBe(true);
  expect(status.error).toBeNull();
}, 30_000);

afterAll(async () => {
  await server.stop();
  context.dispose();
});

describe('LAN server', () => {
  it('serves the three pages offline', async () => {
    for (const [route, marker] of [
      ['/', 'WorshipCast'],
      ['/stage', 'Stage'],
      ['/remote', 'Remote'],
    ] as const) {
      const response = await fetch(`${baseUrl}${route}`);
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toContain('text/html');
      const html = await response.text();
      expect(html.toLowerCase()).toContain(marker.toLowerCase());
      // Nothing may be loaded from the internet.
      expect(html).not.toMatch(/https?:\/\/(?!127\.0\.0\.1|localhost)/);
    }
  });

  it('serves the page assets', async () => {
    for (const asset of ['base.css', 'common.js', 'stage.js', 'remote.js']) {
      const response = await fetch(`${baseUrl}/${asset}`);
      expect(response.status).toBe(200);
    }
  });

  it('reports status without a token', async () => {
    const response = await fetch(`${baseUrl}/api/status`);
    expect(response.status).toBe(200);
    const body = (await response.json()) as { name: string; requiresPin: boolean };
    expect(body.name).toBe('WorshipCastBGC');
    expect(body.requiresPin).toBe(true);
  });

  it('rejects protected state without a token', async () => {
    const response = await fetch(`${baseUrl}/api/state`);
    expect(response.status).toBe(401);
  });

  it('rejects a wrong PIN and a foreign origin', async () => {
    const wrong = await fetch(`${baseUrl}/api/session`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: origin() },
      body: JSON.stringify({ pin: '0000' }),
    });
    expect(wrong.status).toBe(401);

    const foreign = await fetch(`${baseUrl}/api/session`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://evil.example' },
      body: JSON.stringify({ pin: PIN }),
    });
    expect(foreign.status).toBe(403);
  });

  it('returns live state to an authenticated client', async () => {
    live.load(payload());
    const token = await signIn();
    const response = await fetch(`${baseUrl}/api/state`, {
      headers: { authorization: `Bearer ${token}`, origin: origin() },
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as { state: LiveState };
    expect(body.state.slides).toHaveLength(3);
    expect(body.state.sourceTitle).toBe('Network Song');
  });

  it('writes nothing for a stage client and advances for a remote client', async () => {
    live.load(payload());
    const token = await signIn();

    const stage = await connectSocket({ role: 'stage', token });
    const welcome = await stage.next();
    expect(welcome.type).toBe('welcome');
    expect(welcome.role).toBe('stage');

    stage.socket.send(JSON.stringify({ type: 'command', command: 'next' }));
    const denied = await stage.next();
    expect(denied.type).toBe('error');
    expect(String(denied.message)).toMatch(/read-only/i);
    expect(live.getState().index).toBe(0);
    stage.socket.close();

    const remote = await connectSocket({ role: 'remote', token });
    expect((await remote.next()).type).toBe('welcome');

    remote.socket.send(JSON.stringify({ type: 'command', command: 'next' }));
    const update = await remote.next();
    expect(update.type).toBe('live-state');
    expect((update.state as LiveState).index).toBe(1);

    remote.socket.send(JSON.stringify({ type: 'command', command: 'black' }));
    remote.socket.send(JSON.stringify({ type: 'command', command: 'next' }));
    const blackened = await remote.next();
    expect((blackened.state as LiveState).isBlack).toBe(true);
    const advanced = await remote.next();
    expect((advanced.state as LiveState).index).toBe(2);
    expect((advanced.state as LiveState).isBlack).toBe(false);
    remote.socket.close();
  });

  it('rejects a websocket without a valid token', async () => {
    const socket = new WebSocket(`${baseUrl.replace('http', 'ws')}/ws?role=remote&token=bogus`);
    const result = await new Promise<string>((resolve) => {
      socket.once('close', (code) => resolve(`closed:${code}`));
      socket.once('error', () => resolve('error'));
      setTimeout(() => resolve('timeout'), 3000);
    });
    expect(result).not.toBe('timeout');
    socket.terminate();
  });

  it('returns 404 for unknown paths', async () => {
    const response = await fetch(`${baseUrl}/does-not-exist`);
    expect(response.status).toBe(404);
  });
});
