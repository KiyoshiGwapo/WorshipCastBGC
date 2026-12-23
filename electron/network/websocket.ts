import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocket, WebSocketServer } from 'ws';
import { z } from 'zod';
import type { LiveState } from '../../shared/models';
import type { ClientRole, ServerMessage } from '../../shared/realtime';
import { createLogger } from '../utils/logger';
import { isSameOrigin, type SessionStore } from './security';

/**
 * The slice of LiveService the network layer needs. Declared as an interface so the
 * LAN server can be tested without a database or Electron.
 */
export interface LiveController {
  getState(): LiveState;
  next(): LiveState;
  previous(): LiveState;
  goTo(index: number): LiveState;
  setBlack(enabled: boolean): LiveState;
  setClear(enabled: boolean): LiveState;
  setLogo(enabled: boolean): LiveState;
  restore(): LiveState;
  stop(): LiveState;
  setStageMessage(message: string): LiveState;
  setStageNotes(notes: string): LiveState;
}

const log = createLogger('ws');

/** Subprotocol of the LAN pages. They offer it together with their session token. */
const PROTOCOL = 'worshipcast';
/** Commands are tiny. A larger frame closes the connection before it fills the memory. */
const MAX_PAYLOAD_BYTES = 16 * 1024;

const commandSchema = z.object({
  type: z.literal('command'),
  command: z.enum([
    'next',
    'previous',
    'go-to',
    'black',
    'clear',
    'restore',
    'stop',
    'logo-toggle',
    'stage-message',
    'stage-notes',
  ]),
  value: z.number().int().min(0).max(10_000).optional(),
  text: z.string().max(500).optional(),
});

const clientMessageSchema = z.union([commandSchema, z.object({ type: z.literal('ping') })]);

interface ConnectedClient {
  socket: WebSocket;
  role: ClientRole;
  token: string;
}

export interface LiveWebSocketOptions {
  live: LiveController;
  sessions: SessionStore;
  serverVersion: string;
  onClientCountChange?: (count: number) => void;
}

/**
 * WebSocket endpoint for the LAN stage monitor (/ws?role=stage) and remote control
 * (/ws?role=remote).
 *
 * Security model:
 *  - a page from another site is refused (403)
 *  - the session token issued by POST /api/session is required (401 otherwise). It travels
 *    in the Sec-WebSocket-Protocol header, because addresses end up in logs and history
 *  - only the `remote` role may change anything; the stage monitor is read-only
 *  - the role is fixed when the device signs in, so a stage token is refused as remote (403)
 *  - every inbound message is validated with Zod before it reaches a service
 */
export class LiveWebSocketServer {
  private readonly wss: WebSocketServer;
  private readonly clients = new Set<ConnectedClient>();
  private readonly handleUpgrade: (request: IncomingMessage, socket: Duplex, head: Buffer) => void;
  private readonly server: Server;

  constructor(
    server: Server,
    private readonly options: LiveWebSocketOptions,
  ) {
    this.server = server;
    this.wss = new WebSocketServer({
      noServer: true,
      maxPayload: MAX_PAYLOAD_BYTES,
      // Answer with the fixed name only, so the token is never sent back.
      handleProtocols: () => PROTOCOL,
    });
    this.handleUpgrade = (request, socket, head) => this.onUpgrade(request, socket, head);
    server.on('upgrade', this.handleUpgrade);
    this.wss.on('connection', (socket, request) => this.onConnection(socket, request));
  }

  clientCount(): number {
    return this.clients.size;
  }

  broadcastState(state: LiveState): void {
    const message: ServerMessage = { type: 'live-state', state };
    const payload = JSON.stringify(message);
    for (const client of this.clients) {
      if (client.socket.readyState === WebSocket.OPEN) {
        client.socket.send(payload);
      }
    }
  }

  close(): void {
    this.server.off('upgrade', this.handleUpgrade);
    for (const client of this.clients) {
      try {
        client.socket.close(1001, 'Server shutting down');
      } catch {
        client.socket.terminate();
      }
    }
    this.clients.clear();
    this.wss.close();
    this.notifyCount();
  }

  private onUpgrade(request: IncomingMessage, socket: Duplex, head: Buffer): void {
    // This runs before any sign-in, so nothing a device sends may raise an error here:
    // it would reach the operator as an error box in the middle of a service.
    let url: URL;
    try {
      url = new URL(request.url ?? '/ws', 'http://localhost');
    } catch {
      rejectUpgrade(socket, '400 Bad Request');
      return;
    }
    if (!url.pathname.startsWith('/ws')) {
      rejectUpgrade(socket, '404 Not Found');
      return;
    }

    if (!isSameOrigin(request.headers.origin, request.headers.host)) {
      rejectUpgrade(socket, '403 Forbidden');
      log.warn('Rejected a WebSocket connection from another site');
      return;
    }

    const token = offeredToken(request);
    if (!this.options.sessions.validate(token)) {
      rejectUpgrade(socket, '401 Unauthorized');
      log.warn('Rejected a WebSocket connection without a valid session token');
      return;
    }

    const role: ClientRole = url.searchParams.get('role') === 'stage' ? 'stage' : 'remote';
    if (role === 'remote' && !this.options.sessions.canControl(token)) {
      rejectUpgrade(socket, '403 Forbidden');
      log.warn('Rejected a stage session that asked for remote control');
      return;
    }
    this.wss.handleUpgrade(request, socket, head, (ws) => {
      this.wss.emit('connection', ws, request, { role, token });
    });
  }

  private onConnection(socket: WebSocket, request: IncomingMessage): void {
    const url = new URL(request.url ?? '/ws', 'http://localhost');
    const role: ClientRole = url.searchParams.get('role') === 'stage' ? 'stage' : 'remote';
    const token = offeredToken(request);
    const client: ConnectedClient = { socket, role, token };
    this.clients.add(client);
    this.notifyCount();
    log.info(`${role} client connected from ${request.socket.remoteAddress ?? 'unknown'}`);

    this.send(socket, {
      type: 'welcome',
      role,
      requiresPin: this.options.sessions.requiresPin,
      authenticated: true,
      state: this.options.live.getState(),
      serverVersion: this.options.serverVersion,
    });

    socket.on('message', (raw) => this.onMessage(client, raw.toString()));
    socket.on('close', () => {
      this.clients.delete(client);
      this.notifyCount();
    });
    socket.on('error', (error) => {
      log.warn('WebSocket error', error);
      this.clients.delete(client);
      this.notifyCount();
    });
  }

  private onMessage(client: ConnectedClient, raw: string): void {
    // Guard against oversized frames before parsing.
    if (raw.length > 4096) {
      this.send(client.socket, { type: 'error', message: 'Message too large.' });
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      this.send(client.socket, { type: 'error', message: 'Malformed message.' });
      return;
    }

    const result = clientMessageSchema.safeParse(parsed);
    if (!result.success) {
      this.send(client.socket, { type: 'error', message: 'Unknown or invalid command.' });
      return;
    }

    const message = result.data;
    if (message.type === 'ping') {
      this.send(client.socket, { type: 'pong' });
      return;
    }

    if (client.role !== 'remote') {
      this.send(client.socket, { type: 'error', message: 'This device is read-only.' });
      return;
    }

    try {
      const live = this.options.live;
      switch (message.command) {
        case 'next':
          live.next();
          break;
        case 'previous':
          live.previous();
          break;
        case 'go-to':
          if (typeof message.value !== 'number') {
            throw new Error('A slide index is required.');
          }
          live.goTo(message.value);
          break;
        case 'black':
          live.setBlack(true);
          break;
        case 'clear':
          live.setClear(true);
          break;
        case 'restore':
          live.restore();
          break;
        case 'stop':
          live.stop();
          break;
        case 'logo-toggle':
          live.setLogo(!live.getState().showLogo);
          break;
        case 'stage-message':
          live.setStageMessage(message.text ?? '');
          break;
        case 'stage-notes':
          live.setStageNotes(message.text ?? '');
          break;
        default:
          break;
      }
    } catch (error) {
      const text = error instanceof Error ? error.message : 'That command could not be applied.';
      this.send(client.socket, { type: 'error', message: text });
    }
  }

  private send(socket: WebSocket, message: ServerMessage): void {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message));
    }
  }

  private notifyCount(): void {
    this.options.onClientCountChange?.(this.clients.size);
  }
}

/** The session token a page offers as its second subprotocol, or an empty string. */
function offeredToken(request: IncomingMessage): string {
  const offered = (request.headers['sec-websocket-protocol'] ?? '').split(',');
  return offered[0].trim() === PROTOCOL ? (offered[1] ?? '').trim() : '';
}

/** Answer a refused upgrade and close the connection. */
function rejectUpgrade(socket: Duplex, status: string): void {
  // Node leaves this socket without an error listener, so a device that disconnects
  // at this moment would otherwise raise an uncaught error.
  socket.on('error', () => socket.destroy());
  socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`, () => socket.destroy());
}
