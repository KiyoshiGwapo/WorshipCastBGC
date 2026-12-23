import { beforeEach, describe, expect, it } from 'vitest';
import type { AppSettings, NetworkStatus } from '../../shared/models';
import { useSettingsStore } from '../../src/stores/settings-store';

const settings: AppSettings = {
  defaultThemeId: null,
  defaultBibleTranslation: 'KJV',
  projectorDisplayId: null,
  stageDisplayId: null,
  networkEnabled: true,
  networkPort: 5588,
  remotePin: '1111',
  requirePin: true,
  operatorNotes: 'Keep me',
  showReferences: true,
  logoPath: null,
  slideBackground: { kind: 'theme', value: '', dim: 35 },
  autoSave: true,
};

const status: NetworkStatus = {
  enabled: true,
  running: true,
  port: 5588,
  addresses: [],
  stageUrl: null,
  remoteUrl: null,
  qrCodeDataUrl: null,
  connectedClients: 0,
  pin: '1111',
  requirePin: true,
  error: null,
};

describe('settings store network status', () => {
  beforeEach(() => {
    useSettingsStore.setState({ settings, network: null });
  });

  it('shows the new PIN after it is regenerated', () => {
    useSettingsStore.getState().applyNetwork({ ...status, pin: '2222' });
    expect(useSettingsStore.getState().settings).toEqual({ ...settings, remotePin: '2222' });
  });

  it('leaves settings alone when only the device count changes', () => {
    // The Settings page resets its inputs when settings change, so a phone connecting
    // must not wipe a PIN the operator is typing.
    useSettingsStore.getState().applyNetwork({ ...status, connectedClients: 3 });
    expect(useSettingsStore.getState().settings).toBe(settings);
    expect(useSettingsStore.getState().network?.connectedClients).toBe(3);
  });
});
