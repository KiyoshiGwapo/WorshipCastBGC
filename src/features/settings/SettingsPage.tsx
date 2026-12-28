import {
  FolderOpen,
  Monitor,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { AppSettings, BibleTranslation, Theme } from '@shared/models';
import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { api } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';
import { useSettingsStore } from '@/stores/settings-store';
import { LogoSetting } from './LogoSetting';

/** Application settings: projector, defaults, LAN server and data locations. */
export function SettingsPage() {
  const store = useSettingsStore();
  const settings = store.settings;
  const [themes, setThemes] = useState<Theme[]>([]);
  const [translations, setTranslations] = useState<BibleTranslation[]>([]);
  const [portInput, setPortInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    void useSettingsStore.getState().load();
    void api.themes
      .list()
      .then(setThemes)
      .catch(() => setThemes([]));
    void api.bible
      .translations()
      .then(setTranslations)
      .catch(() => setTranslations([]));
  }, []);

  useEffect(() => {
    if (settings) {
      setPortInput(String(settings.networkPort));
      setPinInput(settings.remotePin);
    }
  }, [settings]);

  if (!settings) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-content-muted">
        Loading settings…
      </div>
    );
  }

  const update = (patch: Partial<AppSettings>) => void store.update(patch);
  const network = store.network;
  const projector = store.projector;

  const applyPort = async () => {
    const port = Number(portInput);
    if (!Number.isInteger(port) || port < 1024 || port > 65535) {
      toast.error('Choose a port between 1024 and 65535.');
      return;
    }
    try {
      const status = await api.network.setPort(port);
      store.applyNetwork(status);
      toast.success(`Remote control server is using port ${status.port}.`);
    } catch (error) {
      toast.error(errorMessage(error, 'The port could not be changed.'));
    }
  };

  const applyPin = async () => {
    if (!/^\d{4,8}$/.test(pinInput)) {
      toast.error('The PIN must be 4–8 digits.');
      return;
    }
    try {
      const status = await api.network.setPin(pinInput);
      store.applyNetwork(status);
      toast.success('Remote access PIN updated on every device.');
    } catch (error) {
      toast.error(errorMessage(error, 'The PIN could not be changed.'));
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title="Settings"
        subtitle="Projector, slide defaults, local network and data locations"
        actions={
          <Button
            size="sm"
            variant="ghost"
            icon={<RotateCcw size={13} />}
            onClick={() => setConfirmReset(true)}
          >
            Reset settings
          </Button>
        }
      />

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-4xl space-y-4">
          <SettingsCard title="Presentation defaults" icon={Monitor}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Default theme">
                <select
                  className="input input-sm"
                  value={settings.defaultThemeId ?? ''}
                  onChange={(event) =>
                    update({
                      defaultThemeId: event.target.value ? Number(event.target.value) : null,
                    })
                  }
                >
                  <option value="">Follow theme marked as default</option>
                  {themes.map((theme) => (
                    <option key={theme.id} value={theme.id}>
                      {theme.name}
                      {theme.isBuiltIn ? ' (built-in)' : ''}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Default Bible translation">
                <select
                  className="input input-sm"
                  value={settings.defaultBibleTranslation}
                  onChange={(event) => update({ defaultBibleTranslation: event.target.value })}
                >
                  {translations.length === 0 ? (
                    <option value={settings.defaultBibleTranslation}>
                      {settings.defaultBibleTranslation}
                    </option>
                  ) : null}
                  {translations.map((translation) => (
                    <option key={translation.id} value={translation.id}>
                      {translation.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <ToggleRow
              label="Show verse references on projected slides"
              checked={settings.showReferences}
              onChange={(checked) => update({ showReferences: checked })}
            />
            <ToggleRow
              label="Autosave edits"
              description="Presentations and service plans save automatically shortly after you stop typing."
              checked={settings.autoSave}
              onChange={(checked) => update({ autoSave: checked })}
            />

            <Field label="Operator notes">
              <textarea
                className="input"
                rows={3}
                value={settings.operatorNotes}
                onChange={(event) => update({ operatorNotes: event.target.value })}
                placeholder="Reminders shown in the stage monitor (e.g. microphone 2 is muted)."
              />
            </Field>
          </SettingsCard>

          <SettingsCard title="Projector output" icon={Monitor}>
            <LogoSetting
              fileName={settings.logoPath}
              onChange={(logoPath) => update({ logoPath })}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Projector display">
                <select
                  className="input input-sm"
                  value={settings.projectorDisplayId ?? ''}
                  onChange={async (event) => {
                    const value = event.target.value ? Number(event.target.value) : null;
                    try {
                      const status = await api.projector.setDisplay(value);
                      store.applyProjector(status);
                      await store.update({ projectorDisplayId: value });
                    } catch (error) {
                      toast.error(
                        errorMessage(error, 'The projector display could not be changed.'),
                      );
                    }
                  }}
                >
                  <option value="">Choose automatically</option>
                  {store.displays.map((display) => (
                    <option key={display.id} value={display.id}>
                      {display.label} — {display.width}×{display.height}
                      {display.isPrimary ? ' (primary)' : ''}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Stage monitor window display">
                <select
                  className="input input-sm"
                  value={settings.stageDisplayId ?? ''}
                  onChange={(event) =>
                    update({
                      stageDisplayId: event.target.value ? Number(event.target.value) : null,
                    })
                  }
                >
                  <option value="">Same as operator</option>
                  {store.displays.map((display) => (
                    <option key={display.id} value={display.id}>
                      {display.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.06] bg-surface-900 px-3 py-2 text-xs">
              <span className={projector?.open ? 'badge badge-ok' : 'badge badge-neutral'}>
                {projector?.open ? 'Projector open' : 'Projector closed'}
              </span>
              <span className="text-content-muted">
                {projector?.displayLabel ?? 'No display selected'}
                {projector?.fallback ? ' · preview window fallback' : ''}
              </span>
              <div className="ml-auto flex gap-1.5">
                <Button
                  size="sm"
                  variant={projector?.open ? 'secondary' : 'primary'}
                  onClick={async () => {
                    try {
                      store.applyProjector(
                        projector?.open ? await api.projector.close() : await api.projector.open(),
                      );
                    } catch (error) {
                      toast.error(
                        errorMessage(error, 'The projector window could not be changed.'),
                      );
                    }
                  }}
                >
                  {projector?.open ? 'Turn off projector' : 'Turn on projector'}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void api.projector.openStageWindow()}
                >
                  Open stage window
                </Button>
              </div>
            </div>

            <Button
              size="sm"
              variant="ghost"
              icon={<RefreshCw size={13} />}
              onClick={async () => {
                try {
                  store.applyDisplays(await api.app.displays());
                } catch (error) {
                  toast.error(errorMessage(error, 'Displays could not be refreshed.'));
                }
              }}
            >
              Refresh display list
            </Button>
          </SettingsCard>

          <SettingsCard
            title="Remote control & stage monitor"
            icon={network?.running ? Wifi : WifiOff}
          >
            <ToggleRow
              label="Enable local network server"
              description="Serves the stage monitor and remote control pages to phones and tablets on the same Wi-Fi. No internet is used."
              checked={settings.networkEnabled}
              onChange={async (checked) => {
                try {
                  store.applyNetwork(await api.network.setEnabled(checked));
                  await store.update({ networkEnabled: checked });
                } catch (error) {
                  toast.error(errorMessage(error, 'The network server could not be changed.'));
                }
              }}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Port">
                <div className="flex gap-1.5">
                  <input
                    className="input input-sm"
                    value={portInput}
                    inputMode="numeric"
                    onChange={(event) => setPortInput(event.target.value)}
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void applyPort()}
                    disabled={portInput === String(settings.networkPort)}
                  >
                    Apply
                  </Button>
                </div>
              </Field>
              <Field label="Access PIN">
                <div className="flex gap-1.5">
                  <input
                    className="input input-sm font-mono tracking-widest"
                    value={pinInput}
                    maxLength={8}
                    onChange={(event) => setPinInput(event.target.value.replace(/\D/g, ''))}
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void applyPin()}
                    disabled={pinInput === settings.remotePin}
                  >
                    Apply
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      try {
                        store.applyNetwork(await api.network.regeneratePin());
                      } catch (error) {
                        toast.error(errorMessage(error, 'A new PIN could not be generated.'));
                      }
                    }}
                  >
                    New PIN
                  </Button>
                </div>
              </Field>
            </div>

            <ToggleRow
              label="Require the PIN when connecting"
              description="Phones must enter the PIN once; the session token is kept for the current page."
              checked={settings.requirePin}
              onChange={async (checked) => {
                try {
                  store.applyNetwork(await api.network.setRequirePin(checked));
                  await store.update({ requirePin: checked });
                } catch (error) {
                  toast.error(errorMessage(error, 'That setting could not be changed.'));
                }
              }}
            />

            {network?.error ? (
              <div className="rounded-lg border border-live-500/40 bg-live-500/10 px-3 py-2 text-xs text-live-300">
                {network.error}
              </div>
            ) : null}

            <div className="grid gap-1 rounded-lg border border-white/[0.06] bg-surface-900 p-3 text-caption text-content-muted">
              <p>
                Status:{' '}
                <span className="text-content">
                  {network?.running ? `running on port ${network.port}` : 'stopped'}
                </span>
                {network ? ` · ${network.connectedClients} device(s) connected` : ''}
              </p>
              <p className="truncate">Stage: {network?.stageUrl ?? '—'}</p>
              <p className="truncate">Remote: {network?.remoteUrl ?? '—'}</p>
              <p>Network addresses: {network?.addresses.join(', ') || 'none detected'}</p>
            </div>
          </SettingsCard>

          <SettingsCard title="Data & storage" icon={FolderOpen}>
            <div className="space-y-1 text-caption text-content-muted">
              <p>
                Data folder: <span className="text-content">{store.appInfo?.dataDirectory}</span>
              </p>
              <p>
                Database: <span className="text-content">{store.appInfo?.databasePath}</span>
              </p>
              <p>
                Media: <span className="text-content">{store.appInfo?.mediaDirectory}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void api.app.openDataFolder('data')}
              >
                Open data folder
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void api.app.openDataFolder('media')}
              >
                Open media folder
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void api.app.openDataFolder('logs')}
              >
                Open log folder
              </Button>
            </div>
          </SettingsCard>

          <SettingsCard title="About" icon={ShieldCheck}>
            <dl className="grid grid-cols-2 gap-2 text-caption sm:grid-cols-3">
              <AboutItem
                label="Application"
                value={`${store.appInfo?.name ?? 'WorshipCastBGC'} ${store.appInfo?.version ?? ''}`}
              />
              <AboutItem label="Electron" value={store.appInfo?.electron ?? '—'} />
              <AboutItem label="Chromium" value={store.appInfo?.chrome ?? '—'} />
              <AboutItem label="Node.js" value={store.appInfo?.node ?? '—'} />
              <AboutItem label="Platform" value={store.appInfo?.platform ?? '—'} />
              <AboutItem
                label="Build"
                value={store.appInfo?.isPackaged ? 'Packaged' : 'Development'}
              />
            </dl>
            <p className="text-caption text-content-faint">
              All data stays on this computer. WorshipCastBGC works without an internet connection.
            </p>
          </SettingsCard>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset settings"
        message="Restore every setting to its default value?"
        detail="Songs, presentations, media, themes and service schedules are not affected."
        confirmLabel="Reset settings"
        onCancel={() => setConfirmReset(false)}
        onConfirm={async () => {
          try {
            const fresh = await api.settings.reset();
            useSettingsStore.setState({ settings: fresh });
            toast.success('Settings restored to defaults.');
          } catch (error) {
            toast.error(errorMessage(error, 'Settings could not be reset.'));
          }
          setConfirmReset(false);
        }}
      />
    </div>
  );
}

function SettingsCard({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Monitor;
  children: ReactNode;
}) {
  return (
    <section className="card p-4">
      <header className="mb-3 flex items-center gap-2">
        <Icon size={15} className="text-accent-400" />
        <h2 className="text-sm font-semibold">{title}</h2>
      </header>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <span className="label">{label}</span>
      {children}
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input
        type="checkbox"
        className="checkbox mt-0.5"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        {label}
        {description ? (
          <span className="block text-caption text-content-faint">{description}</span>
        ) : null}
      </span>
    </label>
  );
}

function AboutItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-content-faint">{label}</dt>
      <dd className="truncate text-content" title={value}>
        {value}
      </dd>
    </div>
  );
}
