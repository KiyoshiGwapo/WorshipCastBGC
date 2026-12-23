import crypto from 'node:crypto';
import { MAX_PIN_ATTEMPTS, PIN_LOCKOUT_MS, SESSION_TTL_MS } from '../../shared/constants';
import type { ClientRole } from '../../shared/realtime';

export interface SessionRecord {
  token: string;
  /** What the device signed in as. A stage session can never send commands. */
  role: ClientRole;
  createdAt: number;
  lastSeen: number;
}

export interface AuthResult {
  ok: boolean;
  token?: string;
  message?: string;
}

interface FailureRecord {
  count: number;
  lockedUntil: number;
}

/**
 * Access control for the LAN remote control and stage monitor.
 *
 * - A PIN (never logged) is exchanged for a random session token over HTTP.
 * - Tokens are required for WebSocket connections and expire after 12 hours.
 * - Each token belongs to one role; a stage token cannot open a remote connection.
 * - Repeated wrong PINs from one device trigger a temporary lockout.
 */
export class SessionStore {
  private readonly sessions = new Map<string, SessionRecord>();
  private readonly failures = new Map<string, FailureRecord>();

  constructor(
    private readonly options: {
      getPin: () => string;
      getRequirePin: () => boolean;
    },
  ) {}

  get requiresPin(): boolean {
    return this.options.getRequirePin();
  }

  /** Milliseconds the client is locked out for (0 when not locked). */
  lockoutRemaining(clientId: string): number {
    const record = this.failures.get(clientId);
    if (!record) return 0;
    const remaining = record.lockedUntil - Date.now();
    return remaining > 0 ? remaining : 0;
  }

  /**
   * Exchange a PIN for a session token.
   * When PIN protection is disabled any LAN device can connect (still token gated).
   */
  authenticate(pin: string | undefined, clientId: string, role: ClientRole = 'stage'): AuthResult {
    const lockedFor = this.lockoutRemaining(clientId);
    if (lockedFor > 0) {
      return {
        ok: false,
        message: `Too many incorrect PIN attempts. Try again in ${Math.ceil(lockedFor / 1000)} seconds.`,
      };
    }

    if (this.requiresPin) {
      const expected = this.options.getPin();
      if (!pin || !secureEquals(pin.replace(/\s+/g, ''), expected)) {
        this.recordFailure(clientId);
        return { ok: false, message: 'That PIN is not correct.' };
      }
    }

    this.failures.delete(clientId);
    const token = crypto.randomBytes(24).toString('hex');
    const now = Date.now();
    this.sessions.set(token, { token, role, createdAt: now, lastSeen: now });
    this.prune();
    return { ok: true, token };
  }

  validate(token: string | undefined | null): boolean {
    if (!token) return false;
    const record = this.sessions.get(token);
    if (!record) return false;
    if (Date.now() - record.createdAt > SESSION_TTL_MS) {
      this.sessions.delete(token);
      return false;
    }
    record.lastSeen = Date.now();
    return true;
  }

  /** True when this session may change what is on screen. */
  canControl(token: string): boolean {
    return this.validate(token) && this.sessions.get(token)?.role === 'remote';
  }

  revoke(token: string | undefined | null): void {
    if (token) this.sessions.delete(token);
  }

  revokeAll(): void {
    this.sessions.clear();
  }

  size(): number {
    return this.sessions.size;
  }

  private recordFailure(clientId: string): void {
    const existing = this.failures.get(clientId) ?? { count: 0, lockedUntil: 0 };
    const count = existing.count + 1;
    const lockedUntil =
      count >= MAX_PIN_ATTEMPTS ? Date.now() + PIN_LOCKOUT_MS : existing.lockedUntil;
    this.failures.set(clientId, { count, lockedUntil });
  }

  private prune(): void {
    const cutoff = Date.now() - SESSION_TTL_MS;
    for (const [token, record] of this.sessions) {
      if (record.createdAt < cutoff) this.sessions.delete(token);
    }
    if (this.failures.size > 500) this.failures.clear();
  }
}

/** Constant-time comparison so PIN checks cannot be timed. */
function secureEquals(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

/** Normalise a client identifier for rate limiting (IPv4-mapped IPv6 aware). */
export function normalizeClientId(address: string | undefined): string {
  if (!address) return 'unknown';
  return address.replace(/^::ffff:/, '');
}

/**
 * True when a request comes from a page this server served, or from a program that is not
 * a browser (browsers always send Origin where it matters).
 */
export function isSameOrigin(origin: string | undefined, host: string | undefined): boolean {
  if (!origin) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
