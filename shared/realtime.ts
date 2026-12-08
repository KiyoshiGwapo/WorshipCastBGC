import type { LiveState } from './models';

/**
 * WebSocket protocol used by the LAN stage monitor and remote control.
 * Browsers on the church Wi-Fi speak exactly this protocol.
 */

export type ClientRole = 'stage' | 'remote';

export type RemoteCommand =
  | 'next'
  | 'previous'
  | 'go-to'
  | 'black'
  | 'clear'
  | 'restore'
  | 'stop'
  | 'logo-toggle'
  | 'stage-message'
  | 'stage-notes';

export type ClientMessage =
  | { type: 'authenticate'; pin: string }
  | { type: 'command'; command: RemoteCommand; value?: number; text?: string }
  | { type: 'ping' };

export type ServerMessage =
  | {
      type: 'welcome';
      role: ClientRole;
      requiresPin: boolean;
      authenticated: boolean;
      state: LiveState;
      serverVersion: string;
    }
  | { type: 'auth-result'; ok: boolean; message?: string }
  | { type: 'live-state'; state: LiveState }
  | { type: 'client-count'; count: number }
  | { type: 'error'; message: string }
  | { type: 'pong' };

/** HTTP endpoints exposed by the local server. */
export const LOCAL_API = {
  status: '/api/status',
  state: '/api/state',
  session: '/api/session',
  song: '/api/song',
} as const;
