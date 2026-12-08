import type { AppSettings } from '../../shared/models';
import {
  BIBLE_TRANSLATION_KJV,
  DEFAULT_NETWORK_PORT,
  DEFAULT_REMOTE_PIN,
} from '../../shared/constants';
import type { SettingsRepository } from '../database/repositories/settings-repository';
import { AppError } from '../utils/errors';

const SETTINGS_KEY = 'app.settings';

/**
 * Default settings for a fresh installation.
 * Every value is local: nothing here points at an online service.
 */
export const DEFAULT_APP_SETTINGS: AppSettings = {
  defaultThemeId: null,
  defaultBibleTranslation: BIBLE_TRANSLATION_KJV,
  projectorDisplayId: null,
  stageDisplayId: null,
  networkEnabled: true,
  networkPort: DEFAULT_NETWORK_PORT,
  remotePin: DEFAULT_REMOTE_PIN,
  requirePin: true,
  operatorNotes: '',
  showReferences: true,
  logoPath: null,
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
    this.cache = merged;
    return { ...merged };
  }

  update(patch: Partial<AppSettings>): AppSettings {
    const current = this.get();
    const next = sanitizeSettings({ ...current, ...patch });
    this.repository.set(SETTINGS_KEY, next);
    this.cache = next;
    return { ...next };
  }

  reset(): AppSettings {
    this.repository.set(SETTINGS_KEY, DEFAULT_APP_SETTINGS);
    this.cache = { ...DEFAULT_APP_SETTINGS };
    return { ...DEFAULT_APP_SETTINGS };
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
  const remotePin = pin.length >= 4 ? pin : DEFAULT_REMOTE_PIN;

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
    networkEnabled: input.networkEnabled !== false,
    networkPort: clampPort(input.networkPort),
    remotePin,
    requirePin: input.requirePin !== false,
    operatorNotes:
      typeof input.operatorNotes === 'string' ? input.operatorNotes.slice(0, 2000) : '',
    showReferences: input.showReferences !== false,
    logoPath: typeof input.logoPath === 'string' && input.logoPath ? input.logoPath : null,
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
