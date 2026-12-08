import clsx from 'clsx';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Eye,
  EyeOff,
  Film,
  Images,
  Music,
  PanelsTopLeft,
  Plus,
  Radio,
  SkipBack,
  SkipForward,
  Square,
  Wifi,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { SlideStage } from '@/components/common/SlideStage';
import { useSettingsStore } from '@/stores/settings-store';
import { useLiveStore } from '@/stores/presentation-store';
import { formatDate, todayIso } from '@/utils/format';
import { useDashboardStats } from './hooks/useDashboardStats';

/** Landing page: library overview, next service and live output controls. */
export function DashboardPage() {
  const stats = useDashboardStats();
  const navigate = useNavigate();
  const live = useLiveStore((state) => state.live);
  const liveStore = useLiveStore();
  const projector = useSettingsStore((state) => state.projector);
  const network = useSettingsStore((state) => state.network);
  const settings = useSettingsStore((state) => state.settings);

  const today = todayIso();
  const upcoming =
    [...stats.schedules]
      .filter((schedule) => schedule.serviceDate >= today)
      .sort((a, b) => a.serviceDate.localeCompare(b.serviceDate))[0] ??
    [...stats.schedules].sort((a, b) => b.serviceDate.localeCompare(a.serviceDate))[0] ??
    null;

  const currentSlide = live.slides[live.index] ?? null;
  const nextSlide = live.slides[live.index + 1] ?? null;
  const hasSampleContent =
    stats.songs.some((song) => song.isSample) ||
    stats.presentations.some((presentation) => presentation.isSample) ||
    stats.schedules.some((schedule) => schedule.isSample);

  const startService = async () => {
    const firstItem = upcoming?.items[0];
    if (firstItem) {
      await liveStore.loadScheduleItem(firstItem);
    } else {
      navigate('/schedules');
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.06] px-5 pb-4 pt-5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-400">
            {new Date().toLocaleDateString(undefined, { weekday: 'long' })}
          </p>
          <h1 className="mt-1 text-[24px] font-semibold leading-tight tracking-tight">
            Welcome back
          </h1>
          <p className="mt-0.5 text-xs text-content-muted">
            {new Date().toLocaleDateString(undefined, {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}{' '}
            · everything runs locally on this computer
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant="primary"
            icon={<Radio size={14} />}
            onClick={() => void startService()}
          >
            Start service
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={<Plus size={14} />}
            onClick={() => navigate('/songs')}
          >
            New song
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={<PanelsTopLeft size={14} />}
            onClick={() => navigate('/presentations')}
          >
            New presentation
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <div className="mx-auto max-w-6xl space-y-4">
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              icon={Music}
              label="Songs"
              value={stats.songs.length}
              hint={`${stats.songs.filter((song) => song.isSample).length} sample`}
              onClick={() => navigate('/songs')}
            />
            <StatCard
              icon={PanelsTopLeft}
              label="Presentations"
              value={stats.presentations.length}
              hint={`${stats.presentations.reduce((total, item) => total + item.slides.length, 0)} slides`}
              onClick={() => navigate('/presentations')}
            />
            <StatCard
              icon={Images}
              label="Media files"
              value={stats.media.length}
              hint={`${stats.media.filter((asset) => asset.type === 'video').length} videos`}
              onClick={() => navigate('/media')}
            />
            <StatCard
              icon={BookOpen}
              label="Bible versions"
              value={stats.translations.length}
              hint={
                stats.translations.map((translation) => translation.id).join(', ') ||
                'none imported'
              }
              onClick={() => navigate('/bible')}
            />
          </section>

          <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
            <section className="card flex min-h-0 flex-col p-4">
              <div className="mb-3 flex items-center gap-2">
                <CalendarDays size={15} className="text-accent-400" />
                <h2 className="text-sm font-semibold">Next service</h2>
                {upcoming ? (
                  <span className="ml-auto text-[11px] text-content-faint">
                    {formatDate(upcoming.serviceDate)}
                  </span>
                ) : null}
              </div>

              {upcoming ? (
                <>
                  <div className="flex items-center gap-2">
                    <h3 className="min-w-0 flex-1 truncate text-base font-semibold">
                      {upcoming.title}
                    </h3>
                    <Button
                      size="sm"
                      variant="live"
                      icon={<Radio size={13} />}
                      onClick={() => void startService()}
                    >
                      Go live
                    </Button>
                  </div>
                  <ol className="mt-3 space-y-1.5">
                    {upcoming.items.slice(0, 5).map((item, index) => (
                      <li
                        key={item.id}
                        className="flex items-center gap-2 rounded-lg bg-surface-900 px-2.5 py-1.5 text-xs"
                      >
                        <span className="w-4 text-content-faint">{index + 1}</span>
                        <span className="min-w-0 flex-1 truncate">{item.title}</span>
                        <span className="rounded bg-surface-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-content-faint">
                          {item.type}
                        </span>
                      </li>
                    ))}
                    {upcoming.items.length > 5 ? (
                      <li className="px-2.5 pt-1 text-[11px] text-content-faint">
                        +{upcoming.items.length - 5} more item(s)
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

            <section className="card flex min-h-0 flex-col p-4">
              <div className="mb-2 flex items-center gap-2">
                <Eye size={15} className="text-accent-400" />
                <h2 className="text-sm font-semibold">Live output</h2>
                <span
                  className={clsx('ml-auto badge', live.isLive ? 'badge-live' : 'badge-neutral')}
                >
                  {live.isLive ? 'On air' : 'Idle'}
                </span>
              </div>

              <div className="overflow-hidden rounded-lg border border-white/[0.06] bg-black">
                <div className="aspect-video w-full">
                  <SlideStage slide={live.isBlack || live.isClear ? null : currentSlide} />
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between text-[11px] text-content-faint">
                <span className="truncate">{live.sourceTitle || 'Nothing loaded'}</span>
                <span>
                  {live.slides.length > 0 ? `${live.index + 1} / ${live.slides.length}` : '—'}
                </span>
              </div>
              {nextSlide ? (
                <p className="mt-1 truncate text-[11px] text-content-muted">
                  Next: {nextSlide.text.replace(/\s+/g, ' ').slice(0, 60)}
                </p>
              ) : null}

              <div className="mt-3 grid grid-cols-5 gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<SkipBack size={13} />}
                  onClick={() => void liveStore.previous()}
                  title="Previous slide"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<SkipForward size={13} />}
                  onClick={() => void liveStore.next()}
                  title="Next slide"
                />
                <Button
                  size="sm"
                  variant={live.isBlack ? 'primary' : 'secondary'}
                  icon={live.isBlack ? <Eye size={13} /> : <EyeOff size={13} />}
                  onClick={() => void liveStore.setBlack(!live.isBlack)}
                  title="Black screen (B)"
                />
                <Button
                  size="sm"
                  variant={live.isClear ? 'primary' : 'secondary'}
                  icon={<Square size={13} />}
                  onClick={() => void liveStore.setClear(!live.isClear)}
                  title="Clear text (C)"
                />
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<Square size={13} />}
                  onClick={() => void liveStore.stop()}
                  title="Stop output"
                />
              </div>

              <div className="mt-3 space-y-1 border-t border-white/[0.06] pt-2 text-[11px]">
                <p className="flex items-center gap-1.5 text-content-muted">
                  <span
                    className={clsx(
                      'h-1.5 w-1.5 rounded-full',
                      projector?.open ? 'bg-accent-400' : 'bg-surface-600',
                    )}
                  />
                  Projector: {projector?.open ? (projector.displayLabel ?? 'open') : 'closed'}
                  {projector?.fallback ? ' (preview fallback)' : ''}
                </p>
                <p className="flex items-center gap-1.5 text-content-muted">
                  <Wifi size={11} />
                  Remote: {network?.running ? `port ${network.port}` : 'off'}
                  {network ? ` · ${network.connectedClients} device(s)` : ''}
                </p>
              </div>
              <Button
                className="mt-2"
                size="sm"
                variant="ghost"
                onClick={() => navigate('/remote-control')}
              >
                Remote control &amp; QR code
              </Button>
            </section>
          </div>

          <section className="card p-4">
            <div className="mb-2 flex items-center gap-2">
              <Music size={15} className="text-accent-400" />
              <h2 className="text-sm font-semibold">Recent songs</h2>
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
                      <span className="min-w-0 flex-1 truncate text-xs">
                        {song.title}
                        <span className="ml-1.5 text-content-faint">{song.author}</span>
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

          {hasSampleContent ? (
            <p className="rounded-xl border border-white/[0.06] bg-surface-900 px-3.5 py-2.5 text-[11px] leading-relaxed text-content-faint">
              <Film size={11} className="mr-1 inline" />
              Sample content is included to demonstrate the app. Sample songs, presentations and
              services are labelled and can be deleted safely. Settings:{' '}
              {settings?.defaultBibleTranslation ?? 'KJV'} · the bundled Bible text is public
              domain.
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

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  onClick,
}: {
  icon: typeof Music;
  label: string;
  value: number;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="card card-hover p-4 text-left">
      <div className="flex items-center gap-2.5">
        <span className="stat-tile">
          <Icon size={16} />
        </span>
        <span className="truncate whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.14em] text-content-faint">
          {label}
        </span>
      </div>
      <p className="mt-3 text-[28px] font-semibold leading-none tracking-tight tabular-nums">
        {value}
      </p>
      <p className="mt-1 truncate text-[11px] text-content-faint">{hint}</p>
    </button>
  );
}
