import clsx from 'clsx';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Images,
  Info,
  MonitorPlay,
  Music,
  PanelsTopLeft,
  Radio,
  Smartphone,
  Usb,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { useSettingsStore } from '@/stores/settings-store';
import { useLiveStore } from '@/stores/presentation-store';
import { errorMessage, toast } from '@/stores/app-store';
import { api } from '@/services/api';
import { formatDate, formatDateTime, todayIso } from '@/utils/format';
import { useUsbBackup } from '../backups/useUsbBackup';
import { useDashboardStats } from './hooks/useDashboardStats';

/** Landing page: the next service, what still needs switching on, and the library. */
export function DashboardPage() {
  const stats = useDashboardStats();
  const navigate = useNavigate();
  const liveStore = useLiveStore();
  const projector = useSettingsStore((state) => state.projector);
  const network = useSettingsStore((state) => state.network);
  const applyProjector = useSettingsStore((state) => state.applyProjector);
  const { status: backupStatus, copying, copyToUsb } = useUsbBackup();

  const today = todayIso();
  const upcoming =
    [...stats.schedules]
      .filter((schedule) => schedule.serviceDate >= today)
      .sort((a, b) => a.serviceDate.localeCompare(b.serviceDate))[0] ??
    [...stats.schedules].sort((a, b) => b.serviceDate.localeCompare(a.serviceDate))[0] ??
    null;

  const hasSampleContent =
    stats.songs.some((song) => song.isSample) ||
    stats.presentations.some((presentation) => presentation.isSample) ||
    stats.schedules.some((schedule) => schedule.isSample);

  const startService = async () => {
    const firstItem = upcoming?.items[0];
    if (upcoming && firstItem) {
      await liveStore.loadScheduleItem(firstItem, upcoming.id);
    } else {
      navigate('/schedules');
    }
  };

  const turnOnProjector = async () => {
    try {
      const status = await api.projector.open();
      applyProjector(status);
      if (status.error) toast.error(status.error);
    } catch (error) {
      toast.error(errorMessage(error, 'The projector could not be turned on.'));
    }
  };

  const devices = network?.connectedClients ?? 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="px-5 pb-1 pt-5">
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight">{greeting()}</h1>
        <p className="mt-0.5 text-sm text-content-muted">
          {new Date().toLocaleDateString(undefined, {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <div className="mx-auto max-w-6xl space-y-4">
          <ul className="card divide-y divide-white/[0.08] px-4" aria-label="Ready for the service">
            <ReadyRow
              icon={MonitorPlay}
              title={projector?.open ? 'Projector is on' : 'Projector is off'}
              detail={
                projector?.open
                  ? projector.fallback
                    ? 'No second screen found, so it is showing in a window'
                    : (projector.displayLabel ?? 'Showing on the second screen')
                  : 'Turn it on so the congregation can see the slides'
              }
              ready={projector?.open ?? false}
              action={
                projector?.open ? null : (
                  <Button size="sm" variant="primary" onClick={() => void turnOnProjector()}>
                    Turn on
                  </Button>
                )
              }
            />
            {/* A laptop and projector need no phones, so this shows only once they are on. */}
            {network?.running ? (
              <ReadyRow
                icon={Smartphone}
                title={
                  devices === 0
                    ? 'No phones connected'
                    : `${devices} ${devices === 1 ? 'phone or tablet' : 'phones or tablets'} connected`
                }
                detail="Optional: change slides from a phone on the same Wi-Fi"
                ready={devices > 0}
                action={
                  <Button size="sm" onClick={() => navigate('/remote-control')}>
                    Connect
                  </Button>
                }
              />
            ) : null}
            {backupStatus?.externalCopyDue ? (
              <ReadyRow
                icon={Usb}
                title="Copy your backup to a USB drive"
                detail={
                  backupStatus.lastExternalCopyAt
                    ? `Last copy: ${formatDateTime(backupStatus.lastExternalCopyAt)}`
                    : 'Your backups are on this laptop only'
                }
                ready={false}
                action={
                  <Button size="sm" disabled={copying} onClick={() => void copyToUsb()}>
                    {copying ? 'Copying…' : 'Copy now'}
                  </Button>
                }
              />
            ) : null}
          </ul>

          <section>
            <h2 className="mb-2.5 text-lg">What do you want to show?</h2>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <ShowTile
                icon={Music}
                label="Song"
                detail={count(stats.songs.length, 'song')}
                className="bg-pane-songs text-ink"
                onClick={() => navigate('/songs')}
              />
              <ShowTile
                icon={BookOpen}
                label="Bible verse"
                detail={count(stats.translations.length, 'Bible')}
                className="bg-pane-bible text-white"
                onClick={() => navigate('/bible')}
              />
              <ShowTile
                icon={PanelsTopLeft}
                label="Presentation"
                detail={count(stats.presentations.length, 'presentation')}
                className="bg-pane-slides text-white"
                onClick={() => navigate('/presentations')}
              />
              <ShowTile
                icon={Images}
                label="Picture or video"
                detail={count(stats.media.length, 'file')}
                className="bg-pane-media text-white"
                onClick={() => navigate('/media')}
              />
            </div>
          </section>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <section className="card flex min-h-0 flex-col p-4">
              <div className="mb-3 flex items-center gap-2">
                <CalendarDays size={18} className="text-icon-service" />
                <h2 className="text-base">Next service</h2>
                {upcoming ? (
                  <span className="ml-auto text-caption text-content-faint">
                    {formatDate(upcoming.serviceDate)}
                  </span>
                ) : null}
              </div>

              {upcoming ? (
                <>
                  <div className="flex items-center gap-2">
                    <h3 className="min-w-0 flex-1 truncate text-xl font-semibold">
                      {upcoming.title}
                    </h3>
                    <Button
                      variant="live"
                      icon={<Radio size={16} />}
                      onClick={() => void startService()}
                    >
                      Start service
                    </Button>
                  </div>
                  <ol className="mt-3 space-y-1.5">
                    {upcoming.items.slice(0, 5).map((item, index) => (
                      <li
                        key={item.id}
                        className="flex items-center gap-2 rounded-lg bg-surface-900 px-3 py-2 text-sm"
                      >
                        <span className="w-4 text-content-faint">{index + 1}</span>
                        <span className="min-w-0 flex-1 truncate">{item.title}</span>
                        <span className="rounded bg-surface-800 px-1.5 py-0.5 text-caption capitalize text-content-muted">
                          {item.type}
                        </span>
                      </li>
                    ))}
                    {upcoming.items.length > 5 ? (
                      <li className="px-2.5 pt-1 text-caption text-content-faint">
                        and {upcoming.items.length - 5} more
                      </li>
                    ) : null}
                  </ol>
                  <Button
                    className="mt-3 w-full"
                    size="sm"
                    variant="secondary"
                    icon={<ArrowRight size={13} />}
                    onClick={() => navigate('/schedules')}
                  >
                    Open service planner
                  </Button>
                </>
              ) : (
                <EmptyState
                  icon={CalendarDays}
                  title="No service planned"
                  description="Build an order of worship with songs, scripture and announcements ahead of Sunday."
                  action={
                    <Button size="sm" variant="primary" onClick={() => navigate('/schedules')}>
                      Plan a service
                    </Button>
                  }
                />
              )}
            </section>

            <section className="card p-4">
              <div className="mb-2 flex items-center gap-2">
                <Music size={18} className="text-icon-songs" />
                <h2 className="text-base">Recent songs</h2>
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto"
                  onClick={() => navigate('/songs')}
                >
                  View all
                </Button>
              </div>
              {stats.songs.length === 0 ? (
                <p className="text-xs text-content-muted">
                  No songs yet. Add your first song or import a song file.
                </p>
              ) : (
                <ul className="divide-y divide-white/[0.06]">
                  {[...stats.songs]
                    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                    .slice(0, 5)
                    .map((song) => (
                      <li key={song.id} className="flex items-center gap-2 py-1.5">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm">{song.title}</span>
                          <span className="block truncate text-caption text-content-faint">
                            {song.author}
                          </span>
                        </span>
                        {song.isSample ? <span className="badge badge-neutral">Sample</span> : null}
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<PlayIcon />}
                          onClick={() => void liveStore.loadSong(song.id)}
                        >
                          Present
                        </Button>
                      </li>
                    ))}
                </ul>
              )}
            </section>
          </div>

          {hasSampleContent ? (
            <p className="rounded-xl border border-white/[0.06] bg-surface-900 px-3.5 py-2.5 text-caption leading-relaxed text-content-faint">
              <Info size={13} className="mr-1.5 inline" />
              Some songs, presentations and services are samples. They are labelled, and you can
              delete them safely.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function PlayIcon() {
  return <Radio size={13} />;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  return hour < 18 ? 'Good afternoon' : 'Good evening';
}

function count(total: number, noun: string): string {
  if (total === 0) return 'None yet, add one';
  return `${total} ${noun}${total === 1 ? '' : 's'}`;
}

/** A big tile that answers "What do you want to show?". */
function ShowTile({
  icon: Icon,
  label,
  detail,
  className,
  onClick,
}: {
  icon: typeof Music;
  label: string;
  detail: string;
  className: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className={clsx('pane', className)}>
      <Icon size={30} strokeWidth={1.75} />
      <span>
        <span className="block text-base font-semibold">{label}</span>
        <span className="block text-xs">{detail}</span>
      </span>
    </button>
  );
}

/** One thing to check before a service, with the button that fixes it. */
function ReadyRow({
  icon: Icon,
  title,
  detail,
  ready,
  action,
}: {
  icon: typeof Music;
  title: string;
  detail: string;
  ready: boolean;
  action: ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 py-3">
      <Icon size={20} className={ready ? 'shrink-0 text-ok-400' : 'shrink-0 text-content-faint'} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs text-content-muted">{detail}</p>
      </div>
      {action}
    </li>
  );
}
