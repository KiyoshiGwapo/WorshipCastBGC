import {
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Image as ImageIcon,
  MonitorPlay,
  Power,
  Radio,
  Square,
  StopCircle,
  Type,
} from 'lucide-react';
import type { ProjectorStatus } from '@shared/models';
import { Button } from '@/components/common/Button';
import { SlideStage } from '@/components/common/SlideStage';
import { useLiveStore } from '@/stores/presentation-store';
import { useSettingsStore } from '@/stores/settings-store';
import { errorMessage, toast } from '@/stores/app-store';
import { api } from '@/services/api';

/**
 * The live control column: what the congregation sees, what comes next, and the
 * emergency buttons an operator needs within reach.
 */
export function RightPanel() {
  const live = useLiveStore((state) => state.live);
  const store = useLiveStore();
  const projector = useSettingsStore((state) => state.projector);
  const displays = useSettingsStore((state) => state.displays);
  const settings = useSettingsStore((state) => state.settings);
  const applyProjector = useSettingsStore((state) => state.applyProjector);

  const current = live.slides[live.index] ?? null;
  const next = live.slides[live.index + 1] ?? null;
  const logoUrl = settings?.logoPath ? api.media.toUrl(settings.logoPath, 'image') : null;

  return (
    <aside className="flex w-[344px] shrink-0 flex-col border-l border-white/[0.06] bg-surface-900">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3.5">
        <div className="flex items-center gap-2">
          <Radio size={15} className={live.isLive ? 'text-live-500' : 'text-content-faint'} />
          <h2 className="text-[13.5px] font-semibold tracking-tight">Live Output</h2>
        </div>
        <span
          className={live.isLive ? 'badge badge-live' : 'badge badge-neutral'}
          title={live.isLive ? 'Slides are on the projector' : 'Nothing is being projected'}
        >
          {live.isLive ? 'ON AIR' : 'STANDBY'}
        </span>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        <section>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label mb-0">Slide Preview</span>
            <span className="text-[11px] text-content-faint">
              {live.slides.length > 0 ? `${live.index + 1} / ${live.slides.length}` : '—'}
            </span>
          </div>
          <div className="overflow-hidden rounded-xl border border-white/10">
            <div className="aspect-video w-full">
              <SlideStage
                slide={current}
                isBlack={live.isBlack}
                isClear={live.isClear}
                showLogo={live.showLogo}
                logoUrl={logoUrl}
                overlay={
                  !current ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">
                      <p className="text-xs font-medium text-content-muted">No slide loaded</p>
                      <p className="px-6 text-[10px] leading-relaxed text-content-faint">
                        Choose a song, passage or presentation and press Go Live.
                      </p>
                    </div>
                  ) : live.isBlack ? (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <p className="text-[10px] uppercase tracking-widest text-content-faint">
                        Black screen
                      </p>
                    </div>
                  ) : null
                }
              />
            </div>
          </div>
          <p className="mt-1.5 truncate text-xs font-medium text-content">
            {live.sourceTitle || 'Nothing loaded'}
          </p>
          <p className="truncate text-[11px] text-content-faint">{current?.label ?? '—'}</p>
        </section>

        <section>
          <span className="label">Next Slide</span>
          <div className="overflow-hidden rounded-xl border border-white/10">
            <div className="aspect-video w-full">
              <SlideStage slide={next} showLogo={false} />
            </div>
          </div>
          <p className="mt-1 truncate text-[11px] text-content-faint">
            {next?.label ?? 'End of presentation'}
          </p>
        </section>

        <section className="space-y-2">
          <span className="label">Controls</span>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              icon={<ChevronLeft size={15} />}
              onClick={() => void store.previous()}
              disabled={!live.isLive}
            >
              Previous
            </Button>
            <Button variant="primary" onClick={() => void store.next()} disabled={!live.isLive}>
              Next
              <ChevronRight size={15} />
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Button
              variant={live.isBlack ? 'danger' : 'secondary'}
              size="sm"
              icon={<Square size={13} />}
              onClick={() => void store.setBlack(!live.isBlack)}
              title="Black screen (B)"
            >
              Black
            </Button>
            <Button
              variant={live.isClear ? 'danger' : 'secondary'}
              size="sm"
              icon={<Type size={13} />}
              onClick={() => void store.setClear(!live.isClear)}
              title="Clear text (C)"
            >
              Clear
            </Button>
            <Button
              variant={live.showLogo ? 'primary' : 'secondary'}
              size="sm"
              icon={<ImageIcon size={13} />}
              onClick={() => void store.setLogo(!live.showLogo)}
              title="Toggle logo overlay"
              disabled={!logoUrl}
            >
              Logo
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="live"
              icon={<Power size={14} />}
              onClick={() => void openOutput(applyProjector)}
            >
              Go Live
            </Button>
            <Button
              variant="ghost"
              icon={<StopCircle size={14} />}
              onClick={() => void store.stop()}
              disabled={!live.isLive}
            >
              Stop
            </Button>
          </div>
          {live.isClear ? (
            <p className="flex items-center gap-1 text-[11px] text-amber-300">
              <EyeOff size={12} /> Text is cleared; background is still shown.
            </p>
          ) : null}
        </section>

        <section className="space-y-2 rounded-xl border border-white/[0.06] bg-surface-850 p-3">
          <div className="flex items-center gap-1.5">
            <MonitorPlay
              size={14}
              className={projector?.open ? 'text-ok-400' : 'text-content-faint'}
            />
            <span className="text-xs font-medium">Projector</span>
          </div>
          <p className="text-[11px] leading-snug text-content-muted">
            {projector?.open
              ? `${projector.displayLabel}${projector.fallback ? ' (windowed fallback)' : ''}`
              : 'Output closed. Press F5 to open.'}
          </p>
          {projector?.error ? <p className="text-[11px] text-live-400">{projector.error}</p> : null}
          <select
            className="input input-sm"
            value={settings?.projectorDisplayId ?? ''}
            onChange={(event) => void changeDisplay(event.target.value, applyProjector)}
          >
            <option value="">Automatic (first external display)</option>
            {displays.map((display) => (
              <option key={display.id} value={display.id}>
                {display.label}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              className="flex-1"
              onClick={() => void toggleProjector(applyProjector)}
            >
              {projector?.open ? 'Close output' : 'Open output'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void openStageWindow()}
              title="Open the stage monitor on this computer"
            >
              Stage
            </Button>
          </div>
        </section>

        <SlideQueue />
      </div>
    </aside>
  );
}

/** Quick jump list for the next few slides. */
function SlideQueue() {
  const live = useLiveStore((state) => state.live);
  const goTo = useLiveStore((state) => state.goTo);
  if (live.slides.length < 2) return null;

  const upcoming = live.slides.slice(live.index + 1, live.index + 7);

  return (
    <section>
      <span className="label">Coming up</span>
      <div className="space-y-1">
        {upcoming.map((slide, offset) => {
          const index = live.index + 1 + offset;
          return (
            <button
              key={slide.id + index}
              type="button"
              onClick={() => void goTo(index)}
              className="flex w-full items-center gap-2 rounded-lg border border-white/[0.06] bg-surface-850 px-2.5 py-1.5 text-left transition hover:border-white/15 hover:bg-surface-800"
            >
              <span className="w-4 shrink-0 text-[10px] text-content-faint">{index + 1}</span>
              <span className="truncate text-[11px] text-content-muted">
                {slide.text.split('\n')[0] || slide.label}
              </span>
            </button>
          );
        })}
        {upcoming.length === 0 ? (
          <p className="text-[11px] text-content-faint">This is the last slide.</p>
        ) : null}
      </div>
    </section>
  );
}

async function toggleProjector(apply: (status: ProjectorStatus) => void): Promise<void> {
  try {
    const status = await api.projector.toggle();
    apply(status);
    if (status.error) toast.error(status.error);
  } catch (error) {
    toast.error(errorMessage(error, 'The projector output could not be toggled.'));
  }
}

async function openOutput(apply: (status: ProjectorStatus) => void): Promise<void> {
  try {
    const status = await api.projector.open();
    apply(status);
    if (status.error) toast.error(status.error);
    else toast.success('Projector output opened.');
  } catch (error) {
    toast.error(errorMessage(error, 'The projector output could not be opened.'));
  }
}

async function openStageWindow(): Promise<void> {
  try {
    await api.projector.openStageWindow();
  } catch (error) {
    toast.error(errorMessage(error, 'The stage monitor window could not be opened.'));
  }
}

async function changeDisplay(
  value: string,
  apply: (status: ProjectorStatus) => void,
): Promise<void> {
  try {
    const status = await api.projector.setDisplay(value === '' ? null : Number(value));
    apply(status);
  } catch (error) {
    toast.error(errorMessage(error, 'The projector display could not be changed.'));
  }
}
