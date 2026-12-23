import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { generateRemotePin, SettingsService } from '../../electron/services/settings-service';
import { createTestDatabase, type TestDatabase } from '../helpers/database';

/** The PIN every installation shared before 2026-12-23. It is printed in the public repo. */
const PUBLIC_PIN = '4821';
const SETTINGS_KEY = 'app.settings';

let context: TestDatabase;

/** A new service on the same database behaves like the app after a restart. */
const openSettings = () => new SettingsService(context.database.settings);

beforeEach(() => {
  context = createTestDatabase();
});

afterEach(() => {
  context.dispose();
});

describe('phone connection', () => {
  it('is off on a new installation', () => {
    expect(openSettings().get().networkEnabled).toBe(false);
  });

  it('is off after the settings are reset', () => {
    const settings = openSettings();
    settings.update({ networkEnabled: true });
    expect(settings.reset().networkEnabled).toBe(false);
  });

  it('is turned off on an old installation that never set its own PIN', () => {
    context.database.settings.set(SETTINGS_KEY, { remotePin: PUBLIC_PIN, networkEnabled: true });
    expect(openSettings().get().networkEnabled).toBe(false);
    expect(openSettings().get().networkEnabled).toBe(false);
  });

  it('stays on when the operator turned it on', () => {
    openSettings().update({ networkEnabled: true });
    expect(openSettings().get().networkEnabled).toBe(true);
  });

  it('stays on for an old installation that chose its own PIN', () => {
    context.database.settings.set(SETTINGS_KEY, { remotePin: '907341', networkEnabled: true });
    expect(openSettings().get().networkEnabled).toBe(true);
  });
});

describe('remote PIN', () => {
  it('is not the public PIN on a new installation', () => {
    const { remotePin } = openSettings().get();
    expect(remotePin).toMatch(/^\d{4}$/);
    expect(remotePin).not.toBe(PUBLIC_PIN);
  });

  it('stays the same after a restart', () => {
    const first = openSettings().get().remotePin;
    const stored = context.database.settings.get<{ remotePin: string }>(SETTINGS_KEY);
    expect(stored?.remotePin).toBe(first);
    expect(openSettings().get().remotePin).toBe(first);
  });

  it('replaces a stored public PIN and keeps the other settings', () => {
    context.database.settings.set(SETTINGS_KEY, {
      remotePin: PUBLIC_PIN,
      operatorNotes: 'Mic 2 is muted',
    });
    const settings = openSettings().get();
    expect(settings.remotePin).not.toBe(PUBLIC_PIN);
    expect(settings.operatorNotes).toBe('Mic 2 is muted');
    expect(openSettings().get().remotePin).toBe(settings.remotePin);
  });

  it('keeps a PIN the operator chose', () => {
    openSettings().update({ remotePin: '907341' });
    expect(openSettings().get().remotePin).toBe('907341');
  });

  it('refuses the public PIN with a clear message', () => {
    const settings = openSettings();
    const before = settings.get().remotePin;
    expect(() => settings.update({ remotePin: PUBLIC_PIN })).toThrow(/choose a different pin/i);
    expect(settings.get().remotePin).toBe(before);
  });

  it('does not go back to the public PIN when settings are reset', () => {
    const settings = openSettings();
    settings.update({ remotePin: '907341', operatorNotes: 'Old note' });
    const fresh = settings.reset();
    expect(fresh.remotePin).toMatch(/^\d{4}$/);
    expect(fresh.remotePin).not.toBe(PUBLIC_PIN);
    expect(fresh.operatorNotes).toBe('');
    expect(openSettings().get().remotePin).toBe(fresh.remotePin);
  });

  it('never generates the public PIN', () => {
    const pins = new Set(Array.from({ length: 100_000 }, () => generateRemotePin()));
    expect(pins.has(PUBLIC_PIN)).toBe(false);
    expect([...pins].every((pin) => /^\d{4}$/.test(pin))).toBe(true);
  });
});

describe('slide background', () => {
  it('is the theme background until the operator picks one', () => {
    expect(openSettings().get().slideBackground.kind).toBe('theme');
  });

  it('is remembered after a restart', () => {
    const choice = { kind: 'color', value: '#14532d', dim: 35 } as const;
    openSettings().update({ slideBackground: choice });
    expect(openSettings().get().slideBackground).toEqual(choice);
  });
});
