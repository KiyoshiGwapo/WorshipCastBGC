import { describe, expect, it } from 'vitest';
import { MAX_PIN_ATTEMPTS } from '../../shared/constants';
import { normalizeClientId, SessionStore } from '../../electron/network/security';

function createStore(options: { pin?: string; requirePin?: boolean } = {}): SessionStore {
  const pin = options.pin ?? '4821';
  const requirePin = options.requirePin ?? true;
  return new SessionStore({ getPin: () => pin, getRequirePin: () => requirePin });
}

describe('SessionStore', () => {
  it('exchanges a correct PIN for a token', () => {
    const store = createStore();
    const result = store.authenticate('4821', '10.0.0.5');
    expect(result.ok).toBe(true);
    expect(result.token).toHaveLength(48);
    expect(store.validate(result.token)).toBe(true);
    expect(store.size()).toBe(1);
  });

  it('ignores whitespace inside the entered PIN', () => {
    const store = createStore();
    expect(store.authenticate(' 4 8 2 1 ', '10.0.0.5').ok).toBe(true);
  });

  it('rejects a wrong PIN', () => {
    const store = createStore();
    const result = store.authenticate('0000', '10.0.0.5');
    expect(result.ok).toBe(false);
    expect(result.token).toBeUndefined();
    expect(result.message).toMatch(/not correct/i);
  });

  it('locks a device out after too many failures', () => {
    const store = createStore();
    for (let attempt = 0; attempt < MAX_PIN_ATTEMPTS; attempt += 1) {
      expect(store.authenticate('nope', '10.0.0.9').ok).toBe(false);
    }
    const locked = store.authenticate('4821', '10.0.0.9');
    expect(locked.ok).toBe(false);
    expect(locked.message).toMatch(/too many/i);
    expect(store.lockoutRemaining('10.0.0.9')).toBeGreaterThan(0);
  });

  it('does not lock other devices out', () => {
    const store = createStore();
    for (let attempt = 0; attempt < MAX_PIN_ATTEMPTS; attempt += 1) {
      store.authenticate('nope', '10.0.0.9');
    }
    expect(store.authenticate('4821', '10.0.0.10').ok).toBe(true);
  });

  it('clears a device lockout after a successful sign-in', () => {
    const store = createStore();
    store.authenticate('nope', '10.0.0.5');
    expect(store.authenticate('4821', '10.0.0.5').ok).toBe(true);
    expect(store.lockoutRemaining('10.0.0.5')).toBe(0);
  });

  it('accepts any device when the PIN is disabled', () => {
    const store = createStore({ requirePin: false });
    const result = store.authenticate(undefined, '10.0.0.5');
    expect(result.ok).toBe(true);
    expect(store.requiresPin).toBe(false);
  });

  it('rejects unknown and empty tokens', () => {
    const store = createStore();
    expect(store.validate('unknown')).toBe(false);
    expect(store.validate('')).toBe(false);
    expect(store.validate(null)).toBe(false);
  });

  it('revokes tokens individually and all at once', () => {
    const store = createStore();
    const first = store.authenticate('4821', 'a').token;
    const second = store.authenticate('4821', 'b').token;
    store.revoke(first);
    expect(store.validate(first)).toBe(false);
    expect(store.validate(second)).toBe(true);
    store.revokeAll();
    expect(store.validate(second)).toBe(false);
  });
});

describe('normalizeClientId', () => {
  it('strips the IPv4-mapped IPv6 prefix', () => {
    expect(normalizeClientId('::ffff:192.168.1.20')).toBe('192.168.1.20');
  });

  it('keeps plain addresses and falls back for missing ones', () => {
    expect(normalizeClientId('192.168.1.20')).toBe('192.168.1.20');
    expect(normalizeClientId(undefined)).toBe('unknown');
  });
});
