import crypto from 'node:crypto';
import type { AppSettings } from '../../shared/models';
import {
  BIBLE_TRANSLATION_KJV,
  DEFAULT_NETWORK_PORT,
  RETIRED_REMOTE_PIN,
} from '../../shared/constants';
import { DEFAULT_SLIDE_BACKGROUND, sanitizeSlideBackground } from '../../shared/backgrounds';
import type { SettingsRepository } from '../database/repositories/settings-repository';
import { AppError } from '../utils/errors';

const SETTINGS_KEY = 'app.settings';

/** A random 4-digit PIN that is never the retired public one. */
export function generateRemotePin(): string {
  let pin: string;
  do {
    pin = String(crypto.randomInt(1000, 10_000));
  } while (pin === RETIRED_REMOTE_PIN);
  return pin;
}

/**
 * Default settings for a fresh installation, except the PIN: every installation
 * generates its own. Every value is local: nothing here points at an online service.
 */
const DEFAULT_APP_SETTINGS: Omit<AppSettings, 'remotePin'> = {
  defaultThemeId: null,
  defaultBibleTranslation: BIBLE_TRANSLATION_KJV,
  projectorDisplayId: null,
  stageDisplayId: null,
  // Off until someone wants a phone remote: a laptop and projector do not need it.
  networkEnabled: false,
  networkPort: DEFAULT_NETWORK_PORT,
  requirePin: true,
  operatorNotes: '',
  showReferences: true,
  logoPath: null,
  slideBackground: DEFAULT_SLIDE_BACKGROUND,
  autoSave: true,
};

/**
 * Reads and writes application settings, always returning a complete object.
 * Unknown or missing keys fall back to the defaults, so upgrading is safe.
 */
export class SettingsService {
  private cache: AppSettings | null = null;

  constructor(private readonly repository: SettingsRepository) {}

  get(): AppSettings {
    if (this.cache) return { ...this.cache };
    const stored = this.repository.get<Partial<AppSettings>>(SETTINGS_KEY);
    const merged = sanitizeSettings({ ...DEFAULT_APP_SETTINGS, ...(stored ?? {}) });
    // The server used to be on for everyone. An installation that still has the retired PIN
    // never set up phones, so it gets the new default.
    if (stored?.remotePin === RETIRED_REMOTE_PIN) merged.networkEnabled = false;
    // A PIN generated just now must be saved, or it would change on every start.
    if (stored?.remotePin !== merged.remotePin) this.repository.set(SETTINGS_KEY, merged);
    this.cache = merged;
    return { ...merged };
  }

  update(patch: Partial<AppSettings>): AppSettings {
    if (patch.remotePin === RETIRED_REMOTE_PIN) {
      throw new AppError(
        'VALIDATION',
        `${RETIRED_REMOTE_PIN} was the default PIN and is publicly known. Choose a different PIN.`,
      );
    }
    const current = this.get();
    const next = sanitizeSettings({ ...current, ...patch });
    this.repository.set(SETTINGS_KEY, next);
    this.cache = next;
    return { ...next };
  }

  reset(): AppSettings {
    const fresh = sanitizeSettings(DEFAULT_APP_SETTINGS);
    this.repository.set(SETTINGS_KEY, fresh);
    this.cache = fresh;
    return { ...fresh };
  }
}

/**
 * Coerce stored JSON into valid settings. This runs on every read, which means a
 * hand-edited or corrupted settings row can never crash the application.
 */
export function sanitizeSettings(input: Partial<AppSettings>): AppSettings {
  const clampPort = (value: unknown): number => {
    const port = Number(value);
    if (!Number.isInteger(port) || port < 1024 || port > 65535) return DEFAULT_NETWORK_PORT;
    return port;
  };

  const pin =
    typeof input.remotePin === 'string' ? input.remotePin.replace(/\D/g, '').slice(0, 8) : '';
  const remotePin = pin.length >= 4 && pin !== RETIRED_REMOTE_PIN ? pin : generateRemotePin();

  return {
    defaultThemeId:
      typeof input.defaultThemeId === 'number' && Number.isFinite(input.defaultThemeId)
        ? input.defaultThemeId
        : null,
    defaultBibleTranslation:
      typeof input.defaultBibleTranslation === 'string' && input.defaultBibleTranslation.trim()
        ? input.defaultBibleTranslation.trim()
        : BIBLE_TRANSLATION_KJV,
    projectorDisplayId:
      typeof input.projectorDisplayId === 'number' ? input.projectorDisplayId : null,
    stageDisplayId: typeof input.stageDisplayId === 'number' ? input.stageDisplayId : null,
    networkEnabled: input.networkEnabled === true,
    networkPort: clampPort(input.networkPort),
    remotePin,
    requirePin: input.requirePin !== false,
    operatorNotes:
      typeof input.operatorNotes === 'string' ? input.operatorNotes.slice(0, 2000) : '',
    showReferences: input.showReferences !== false,
    logoPath: typeof input.logoPath === 'string' && input.logoPath ? input.logoPath : null,
    slideBackground: sanitizeSlideBackground(input.slideBackground),
    autoSave: input.autoSave !== false,
  };
}

export function validatePin(pin: string): string {
  const digits = pin.replace(/\D/g, '');
  if (digits.length < 4 || digits.length > 8) {
    throw new AppError('VALIDATION', 'The access PIN must contain between 4 and 8 digits.');
  }
  return digits;
}

export function validatePort(port: number): number {
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new AppError('VALIDATION', 'Choose a port between 1024 and 65535.');
  }
  return port;
}
