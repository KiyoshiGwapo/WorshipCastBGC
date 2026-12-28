import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'node:http';
import QRCode from 'qrcode';
import type { AppSettings, LiveState, NetworkStatus } from '../../shared/models';
import { createLogger } from '../utils/logger';
import { listLocalAddresses } from './ip-discovery';
import { SessionStore } from './security';
import { createApiRouter } from './routes/api-routes';
import { createPageRouter } from './routes/page-routes';
import { LiveWebSocketServer, type LiveController } from './websocket';

const log = createLogger('network');

export interface NetworkServerDependencies {
  live: LiveController;
  getSettings: () => AppSettings;
  serverVersion: string;
  /** Folder containing index.html, stage.html, remote.html and their assets. */
  webRoot: string;
  onStatusChange?: (status: NetworkStatus) => void;
}

/**
 * The local HTTP + WebSocket server that powers the stage monitor and remote control.
 *
 * It binds to 0.0.0.0 so phones on the church Wi-Fi can connect, but it never makes
 * outbound internet requests and requires no internet connection to function.
 */
export class NetworkServer {
  private httpServer: http.Server | null = null;
  private wsServer: LiveWebSocketServer | null = null;
  private clients = 0;
  private qrCodeDataUrl: string | null = null;
  private lastError: string | null = null;
  private readonly sessions: SessionStore;
  /** PIN rules the current sessions were issued under. */
  private sessionRules: string | null = null;

  constructor(private readonly deps: NetworkServerDependencies) {
    this.sessions = new SessionStore({
      getPin: () => this.deps.getSettings().remotePin,
      getRequirePin: () => this.deps.getSettings().requirePin,
    });
  }

  /** Exposed for rotating sessions when the operator sets a PIN. */
  getSessionStore(): SessionStore {
    return this.sessions;
  }

  status(): NetworkStatus {
    const settings = this.deps.getSettings();
    const addresses = listLocalAddresses();
    const running = Boolean(this.httpServer?.listening);
    const host = addresses[0] ?? 'localhost';
    const base = `http://${host}:${settings.networkPort}`;
    return {
      enabled: settings.networkEnabled,
      running,
      port: settings.networkPort,
      addresses,
      stageUrl: running ? `${base}/stage` : null,
      remoteUrl: running ? `${base}/remote` : null,
      qrCodeDataUrl: running ? this.qrCodeDataUrl : null,
      connectedClients: this.clients,
      pin: settings.remotePin,
      requirePin: settings.requirePin,
      error: this.lastError,
    };
  }

  async start(): Promise<NetworkStatus> {
    await this.stop();
    const settings = this.deps.getSettings();
    this.lastError = null;
    this.clients = 0;

    // Every path that changes the PIN rules ends in a restart, so checking here signs
    // devices out no matter which screen made the change.
    const rules = `${settings.requirePin}:${settings.remotePin}`;
    if (this.sessionRules !== null && this.sessionRules !== rules) this.sessions.revokeAll();
    this.sessionRules = rules;

    if (!settings.networkEnabled) {
      log.info('LAN server disabled in settings');
      this.notify();
      return this.status();
    }

    const app = express();
    app.disable('x-powered-by');
    app.use(express.json({ limit: '32kb' }));
    app.use((_req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('X-Robots-Tag', 'noindex');
      next();
    });
    app.use(
      '/api',
      createApiRouter({
        live: this.deps.live,
        sessions: this.sessions,
        serverVersion: this.deps.serverVersion,
        connectedClients: () => this.clients,
      }),
    );
    app.use(createPageRouter(this.deps.webRoot));
    app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      log.error('Unhandled LAN request error', error);
      res.status(500).json({ error: 'The local server could not handle that request.' });
    });

    const server = http.createServer(app);
    this.httpServer = server;
    this.wsServer = new LiveWebSocketServer(server, {
      live: this.deps.live,
      sessions: this.sessions,
      serverVersion: this.deps.serverVersion,
      onClientCountChange: (count) => {
        this.clients = count;
        this.notify();
      },
    });

    try {
      await listen(server, settings.networkPort);
      const remoteUrl = this.status().remoteUrl ?? '';
      this.qrCodeDataUrl = await QRCode.toDataURL(remoteUrl, {
        margin: 1,
        width: 320,
        color: { dark: '#0b1220', light: '#ffffff' },
      });
      log.info(`LAN server listening on port ${settings.networkPort}`);
    } catch (error) {
      this.lastError = describeListenError(error, settings.networkPort);
      log.error(`LAN server could not start: ${this.lastError}`);
      await this.stop();
    }

    this.notify();
    return this.status();
  }

  async stop(): Promise<void> {
    const ws = this.wsServer;
    const server = this.httpServer;
    this.wsServer = null;
    this.httpServer = null;
    this.clients = 0;
    this.qrCodeDataUrl = null;

    try {
      ws?.close();
    } catch (error) {
      log.warn('Error while closing the websocket server', error);
    }

    if (server) {
      await new Promise<void>((resolve) => {
        try {
          server.close(() => resolve());
          server.closeAllConnections?.();
        } catch {
          resolve();
        }
        // Never wait forever on a stuck socket.
        setTimeout(resolve, 1500);
      });
    }
  }

  async restart(): Promise<NetworkStatus> {
    return this.start();
  }

  broadcastLiveState(state: LiveState): void {
    this.wsServer?.broadcastState(state);
  }

  private notify(): void {
    try {
      this.deps.onStatusChange?.(this.status());
    } catch (error) {
      log.warn('A network status listener failed', error);
    }
  }
}

function listen(server: http.Server, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const onError = (error: Error) => {
      server.off('listening', onListening);
      reject(error);
    };
    const onListening = () => {
      server.off('error', onError);
      resolve();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, '0.0.0.0');
  });
}

function describeListenError(error: unknown, port: number): string {
  const code = (error as NodeJS.ErrnoException)?.code;
  if (code === 'EADDRINUSE') {
    return `Port ${port} is already in use by another program. Choose a different port in Settings → Remote control & stage monitor.`;
  }
  if (code === 'EACCES') {
    return `Windows did not allow WorshipCastBGC to open port ${port}. Choose a port above 1024.`;
  }
  return `The local server could not start (${code ?? 'unknown error'}). Remote control and stage monitor are unavailable, but presenting still works.`;
}
