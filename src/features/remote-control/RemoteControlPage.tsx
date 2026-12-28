import { Copy, KeyRound, Power, QrCode, RefreshCw, Smartphone, Wifi, WifiOff } from 'lucide-react';
import { useEffect } from 'react';
import { Button } from '@/components/common/Button';
import { PageHeader } from '@/components/common/PageHeader';
import { api } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';
import { useSettingsStore } from '@/stores/settings-store';

/** LAN remote control: QR pairing, PIN, connection status and the server toggle. */
export function RemoteControlPage() {
  const store = useSettingsStore();
  const network = store.network;
  const settings = store.settings;

  useEffect(() => {
    void useSettingsStore.getState().load();
  }, []);

  const running = network?.running ?? false;

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied.`);
    } catch {
      toast.error('The clipboard is not available. Select the address and copy it manually.');
    }
  };

  const toggleServer = async () => {
    try {
      const status = await api.network.setEnabled(!running);
      store.applyNetwork(status);
      await store.update({ networkEnabled: !running });
    } catch (error) {
      toast.error(errorMessage(error, 'The remote control server could not be changed.'));
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title="Remote control"
        subtitle="Control the projector from a phone or tablet on the same Wi-Fi — no internet required"
        actions={
          <Button
            size="sm"
            variant="secondary"
            icon={<RefreshCw size={14} />}
            onClick={() => void store.refreshNetwork()}
          >
            Refresh
          </Button>
        }
      />

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="mx-auto grid max-w-5xl gap-4 lg:grid-cols-[1fr_1.1fr]">
          <section className="card flex flex-col items-center p-5">
            {running && network?.qrCodeDataUrl ? (
              <>
                <div className="rounded-xl bg-white p-3">
                  <img
                    src={network.qrCodeDataUrl}
                    alt="QR code for the remote control page"
                    className="h-52 w-52"
                  />
                </div>
                <p className="mt-3 text-sm font-semibold">Scan to open the remote</p>
                <p className="mt-0.5 text-center text-caption text-content-muted">
                  Point the phone camera at this code while it is on the church Wi-Fi.
                </p>
                <p className="mt-2 break-all text-center font-mono text-caption text-content">
                  {network.remoteUrl}
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Copy size={13} />}
                    onClick={() => void copy(network.remoteUrl ?? '', 'Remote address')}
                  >
                    Copy address
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (network.remoteUrl) {
                        void api.app.openExternalLink(network.remoteUrl).catch((error: unknown) => {
                          toast.error(errorMessage(error, 'The remote page could not be opened.'));
                        });
                      }
                    }}
                  >
                    Open in browser
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center py-8 text-center">
                <WifiOff size={28} className="text-content-faint" />
                <p className="mt-2 text-sm font-semibold">Remote control is offline</p>
                <p className="mt-1 max-w-sm text-xs text-content-muted">
                  The local server is stopped, so no phone can connect. Start it to show a QR code
                  and pairing PIN.
                </p>
                <Button
                  className="mt-3"
                  size="sm"
                  variant="primary"
                  icon={<Power size={13} />}
                  onClick={() => void toggleServer()}
                >
                  Start remote server
                </Button>
              </div>
            )}

            {network?.error ? (
              <div className="mt-3 w-full rounded-lg border border-live-500/40 bg-live-500/10 px-3 py-2 text-caption text-live-300">
                {network.error}
              </div>
            ) : null}
          </section>

          <div className="space-y-3">
            <section className="card p-4">
              <div className="mb-2 flex items-center gap-2">
                {running ? (
                  <Wifi size={15} className="text-accent-400" />
                ) : (
                  <WifiOff size={15} className="text-content-faint" />
                )}
                <h2 className="text-sm font-semibold">Server status</h2>
                <span
                  className={running ? 'badge badge-ok ml-auto' : 'badge badge-neutral ml-auto'}
                >
                  {running ? 'Running' : 'Stopped'}
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-2 text-caption">
                <Info label="Port" value={String(network?.port ?? settings?.networkPort ?? 5588)} />
                <Info label="Connected devices" value={String(network?.connectedClients ?? 0)} />
                <Info label="Remote page" value={network?.remoteUrl ?? '—'} />
                <Info label="Stage page" value={network?.stageUrl ?? '—'} />
              </dl>
              <div className="mt-2 rounded-lg bg-surface-900 p-2 text-caption text-content-muted">
                <p className="font-medium text-content">LAN addresses</p>
                <p className="break-all">
                  {network?.addresses.length
                    ? network.addresses.join(' · ')
                    : 'No network detected'}
                </p>
                <p className="mt-1 text-content-faint">
                  The server only listens on the local network. It is never exposed to the internet.
                </p>
              </div>
              <Button
                className="mt-2 w-full"
                size="sm"
                variant={running ? 'secondary' : 'primary'}
                icon={<Power size={13} />}
                onClick={() => void toggleServer()}
              >
                {running ? 'Stop remote server' : 'Start remote server'}
              </Button>
            </section>

            <section className="card p-4">
              <div className="mb-2 flex items-center gap-2">
                <KeyRound size={15} className="text-accent-400" />
                <h2 className="text-sm font-semibold">Pairing PIN</h2>
                <span className="ml-auto badge badge-neutral">
                  {settings?.requirePin ? 'Required' : 'Not required'}
                </span>
              </div>
              <p className="text-caption text-content-muted">
                Devices enter this PIN once. The app then issues a session token for that device, so
                the PIN is not sent with every tap.
              </p>
              <div className="mt-2 flex items-center gap-2">
                <span className="rounded-lg border border-white/10 bg-surface-950 px-3 py-1.5 font-mono text-lg tracking-[0.35em]">
                  {settings?.remotePin ?? '----'}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    try {
                      store.applyNetwork(await api.network.regeneratePin());
                      await store.load();
                      toast.success('A new PIN was generated. Every device must enter it again.');
                    } catch (error) {
                      toast.error(errorMessage(error, 'A new PIN could not be generated.'));
                    }
                  }}
                >
                  New PIN
                </Button>
              </div>
            </section>

            {!network?.qrCodeDataUrl && running ? (
              <p className="flex items-center gap-1.5 text-caption text-content-faint">
                <QrCode size={12} /> A QR code appears once a network address is available.
              </p>
            ) : null}
          </div>
        </div>
        <RemoteGuide />
      </div>
    </div>
  );
}

const BUTTONS: ReadonlyArray<[string, string]> = [
  ['Next slide', 'Shows the next slide.'],
  ['Back', 'Shows the slide before.'],
  ['Black screen', 'Turns the projector black.'],
  ['Hide text', 'Hides the words and keeps the background.'],
  ['Show slide', 'Brings the slide back after Black screen or Hide text.'],
  ['Logo', 'Shows the church logo. Choose the picture in Settings first.'],
  ['End slides', 'Takes the slides off the screen.'],
];

const PROBLEMS: ReadonlyArray<[string, string]> = [
  [
    'The phone cannot connect',
    'Check that the server is running and the phone is on the same Wi-Fi, not mobile data or a guest network. Allow WorshipCastBGC through Windows Firewall for private networks.',
  ],
  ['The PIN is refused', 'After eight wrong tries, wait one minute. Use the PIN on this page.'],
  [
    'The phone asks for the PIN again',
    'This happens after closing the tab, after 12 hours or after a new PIN. Enter the PIN again.',
  ],
  [
    'The remote server does not start',
    'Another program may be using the port. Change the port in Settings.',
  ],
];

function RemoteGuide() {
  return (
    <section
      aria-labelledby="remote-guide-title"
      className="card mx-auto mt-4 max-w-5xl p-4 text-caption text-content-muted"
    >
      <h2
        id="remote-guide-title"
        className="flex items-center gap-2 text-sm font-semibold text-content"
      >
        <Smartphone size={14} /> Phone remote guide
      </h2>
      <div className="mt-3 grid gap-4 lg:grid-cols-3">
        <div>
          <h3 className="mb-1 font-semibold text-content">How to connect</h3>
          <ol className="list-decimal space-y-1 pl-4">
            <li>Press Start remote server on this page.</li>
            <li>Join the phone to the same Wi-Fi as this computer.</li>
            <li>Scan the QR code, or type the remote address into the phone browser.</li>
            <li>Enter the PIN shown on this page.</li>
            <li>Open a song, Bible passage or presentation here and press Go Live.</li>
          </ol>
        </div>
        <div>
          <h3 className="mb-1 font-semibold text-content">Buttons on the phone</h3>
          <dl className="space-y-1">
            {BUTTONS.map(([name, use]) => (
              <div key={name}>
                <dt className="inline font-medium text-content">{name}: </dt>
                <dd className="inline">{use}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-1">Tap a slide in the list to show that slide.</p>
        </div>
        <div>
          <h3 className="mb-1 font-semibold text-content">If something is wrong</h3>
          <dl className="space-y-2">
            {PROBLEMS.map(([problem, fix]) => (
              <div key={problem}>
                <dt className="font-medium text-content">{problem}</dt>
                <dd>{fix}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-content-faint">{label}</dt>
      <dd className="truncate text-content" title={value}>
        {value}
      </dd>
    </div>
  );
}
