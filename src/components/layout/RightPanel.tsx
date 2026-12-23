import clsx from 'clsx';
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  MonitorPlay,
  Radio,
  SkipForward,
  Wallpaper,
  Square,
  StopCircle,
  Type,
} from 'lucide-react';
import { useState } from 'react';
import type { ProjectorStatus } from '@shared/models';
import { Button } from '@/components/common/Button';
import { SlideStage } from '@/components/common/SlideStage';
import { BackgroundPicker } from './BackgroundPicker';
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

  const [choosingBackground, setChoosingBackground] = useState(false);

  const current = live.slides[live.index] ?? null;
  const next = live.slides[live.index + 1] ?? null;
  const projectorOn = projector?.open ?? false;
  // Slides only reach the congregation when the projector is on as well.
  const status = !live.isLive
    ? { label: 'Standby', badge: 'badge-neutral', hint: 'No slides are being shown' }
    : projectorOn
      ? { label: 'On air', badge: 'badge-live', hint: 'Slides are on the projector' }
      : { label: 'Projector is off', badge: 'badge-warn', hint: 'Turn on the projector below' };
  const logoUrl = settings?.logoPath ? api.media.toUrl(settings.logoPath, 'image') : null;

  return (
    <aside className="flex w-[344px] shrink-0 flex-col border-l border-white/[0.06] bg-surface-900">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3.5">
        <div className="flex items-center gap-2">
          <Radio
            size={17}
            className={live.isLive && projectorOn ? 'text-live-400' : 'text-content-faint'}
          />
          <h2 className="text-base font-semibold tracking-tight">Live screen</h2>
        </div>
        <span className={`badge ${status.badge}`} title={status.hint}>
          {status.label}
        </span>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        <section>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label mb-0">On screen now</span>
            <span className="text-caption text-content-faint">
              {live.slides.length > 0 ? `Slide ${live.index + 1} of ${live.slides.length}` : ''}
            </span>
          </div>
          <div
            className={clsx(
              'overflow-hidden rounded-xl border-2',
              live.isLive && projectorOn ? 'border-live-500' : 'border-white/[0.14]',
            )}
          >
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
                      <p className="px-6 text-caption leading-relaxed text-content-faint">
                        Choose a song, passage or presentation and press Go Live.
                      </p>
                    </div>
                  ) : live.isBlack ? (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <p className="text-caption text-content-faint">Black screen</p>
                    </div>
                  ) : null
                }
              />
            </div>
          </div>
          <p className="mt-1.5 truncate text-xs font-medium text-content">
            {live.sourceTitle || 'Nothing loaded'}
          </p>
          <p className="truncate text-caption text-content-faint">{current?.label ?? '—'}</p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-2 w-full"
            icon={<Wallpaper size={14} />}
            onClick={() => setChoosingBackground(true)}
            title="Choose a picture, video or color behind the words"
          >
            Change background
          </Button>
        </section>

        <section className="space-y-2" aria-label="Slide controls">
          <div className="grid grid-cols-[1fr_1.4fr] gap-2">
            <Button
              variant="secondary"
              className="min-h-[52px]"
              icon={<ChevronLeft size={18} />}
              onClick={() => void store.previous()}
              disabled={!live.isLive}
              title="Previous slide (Left arrow)"
            >
              Back
            </Button>
            <Button
              variant="primary"
              className="min-h-[52px] text-base"
              onClick={() => void store.next()}
              disabled={!live.isLive}
              title="Next slide (Right arrow or Space)"
            >
              Next slide
              <ChevronRight size={18} />
            </Button>
          </div>
          <div className="grid grid-cols-[1fr_1.3fr_1fr] gap-2">
            <Button
              variant={live.isBlack ? 'live' : 'secondary'}
              size="sm"
              icon={<Square size={14} />}
              onClick={() => void store.setBlack(!live.isBlack)}
              aria-pressed={live.isBlack}
              title="Black screen (B)"
            >
              Black
            </Button>
            <Button
              variant={live.isClear ? 'live' : 'secondary'}
              size="sm"
              icon={<Type size={14} />}
              onClick={() => void store.setClear(!live.isClear)}
              aria-pressed={live.isClear}
              title="Hide the text, keep the background (C)"
            >
              Hide text
            </Button>
            <Button
              variant={live.showLogo ? 'primary' : 'secondary'}
              size="sm"
              icon={<ImageIcon size={14} />}
              onClick={() => void store.setLogo(!live.showLogo)}
              aria-pressed={live.showLogo}
              title={logoUrl ? 'Show the church logo' : 'Choose a logo in Settings first'}
              disabled={!logoUrl}
            >
              Logo
            </Button>
          </div>
          {live.isBlack || live.isClear ? (
            <p className="rounded-lg bg-warn-500/20 px-2.5 py-1.5 text-caption text-warn-300">
              {live.isBlack
                ? 'The screen is black. Press Black again to show the slide.'
                : 'The text is hidden. Press Hide text again to show it.'}
            </p>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            icon={<StopCircle size={14} />}
            onClick={() => void store.stop()}
            disabled={!live.isLive}
          >
            End slides
          </Button>
          <NextServiceItem />
        </section>

        <section>
          <span className="label">Next slide</span>
          <div className="flex items-center gap-3">
            <div className="w-[136px] shrink-0 overflow-hidden rounded-lg border border-white/[0.14]">
              <div className="aspect-video w-full">
                <SlideStage slide={next} showLogo={false} />
              </div>
            </div>
            <p className="line-clamp-3 min-w-0 text-xs text-content-muted">
              {next
                ? next.label
                : live.slides.length > 0
                  ? 'This is the last slide'
                  : 'Nothing yet'}
            </p>
          </div>
        </section>

        <section className="space-y-2 rounded-xl border border-white/[0.06] bg-surface-850 p-3">
          <div className="flex items-center gap-1.5">
            <MonitorPlay
              size={14}
              className={projector?.open ? 'text-ok-400' : 'text-content-faint'}
            />
            <span className="text-xs font-medium">Projector</span>
          </div>
          <p className="text-caption leading-snug text-content-muted">
            {projector?.open
              ? `${projector.displayLabel}${projector.fallback ? ' (windowed fallback)' : ''}`
              : 'Off. The congregation cannot see any slides.'}
          </p>
          {projector?.error ? (
            <p className="text-caption text-live-400">{projector.error}</p>
          ) : null}
          <select
            aria-label="Projector display"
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
              variant={projectorOn ? 'secondary' : 'primary'}
              className="flex-1"
              onClick={() => void toggleProjector(applyProjector)}
              title="Turn the projector screen on or off (F5)"
            >
              {projectorOn ? 'Turn off projector' : 'Turn on projector'}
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

      <BackgroundPicker open={choosingBackground} onClose={() => setChoosingBackground(false)} />
    </aside>
  );
}

/** Continues the service from the operator's place, also after other content or End slides. */
function NextServiceItem() {
  const place = useLiveStore((state) => state.live.service);
  const busy = useLiveStore((state) => state.advancingService);
  const nextScheduleItem = useLiveStore((state) => state.nextScheduleItem);
  if (!place) return null;

  const label = place.nextItem ? `Next item: ${place.nextItem.title}` : 'Last item in this service';

  return (
    <div className="space-y-1 border-t border-white/[0.06] pt-2">
      <Button
        variant="secondary"
        className="w-full min-w-0"
        icon={<SkipForward size={14} className="shrink-0" />}
        // The second click of a double click would skip an item.
        onClick={(event) => {
          if (event.detail <= 1) void nextScheduleItem();
        }}
        disabled={!place.nextItem || busy}
        title={label}
      >
        <span className="truncate">{label}</span>
      </Button>
      <p className="text-center text-caption text-content-faint">
        Item {Math.min(place.itemIndex + 1, place.itemCount)} of {place.itemCount} in{' '}
        {place.scheduleTitle}
      </p>
    </div>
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
              <span className="w-4 shrink-0 text-caption text-content-faint">{index + 1}</span>
              <span className="truncate text-caption text-content-muted">
                {slide.text.split('\n')[0] || slide.label}
              </span>
            </button>
          );
        })}
        {upcoming.length === 0 ? (
          <p className="text-caption text-content-faint">This is the last slide.</p>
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
