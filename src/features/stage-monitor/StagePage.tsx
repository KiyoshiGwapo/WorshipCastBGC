import { AlertTriangle, Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SlideStage } from '@/components/common/SlideStage';
import { useLiveStore } from '@/stores/presentation-store';

/**
 * In-app confidence monitor (also mirrored by the LAN page at /stage).
 *
 * Designed for high contrast in a dark auditorium: large lyrics, the next slide,
 * a live clock and any alert the operator sends.
 */
export function StagePage() {
  const live = useLiveStore((state) => state.live);
  const current = live.slides[live.index] ?? null;
  const next = live.slides[live.index + 1] ?? null;

  return (
    <div className="flex h-screen w-screen flex-col bg-surface-950 text-white">
      <header className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-300">
            WorshipCastBGC
          </p>
          <h1 className="truncate text-xl font-bold">
            {live.sourceTitle || 'No presentation loaded'}
          </h1>
        </div>
        <div className="flex items-center gap-6">
          <p className="text-sm font-medium text-content-muted">
            {live.slides.length > 0 ? `Slide ${live.index + 1} of ${live.slides.length}` : '—'}
          </p>
          <StageClock />
        </div>
      </header>

      {live.stageMessage ? (
        <div className="flex items-center gap-3 bg-amber-400 px-6 py-2.5 text-surface-950">
          <AlertTriangle size={20} className="shrink-0" />
          <p className="text-base font-semibold">{live.stageMessage}</p>
        </div>
      ) : null}

      <main className="grid min-h-0 flex-1 grid-cols-[1.6fr_1fr] gap-4 p-4">
        <section className="flex min-h-0 flex-col rounded-xl border border-white/10 bg-black/40 p-5">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-content-faint">
            Now
          </p>
          <div className="flex-1 overflow-y-auto">
            <p className="whitespace-pre-wrap text-[clamp(1.6rem,3.2vw,3.4rem)] font-semibold leading-tight">
              {current?.text || '—'}
            </p>
            {current?.reference ? (
              <p className="mt-3 text-lg text-accent-300">{current.reference}</p>
            ) : null}
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-content-faint">
            <span className="truncate">{current?.label ?? ''}</span>
            {live.isBlack ? <span className="text-live-400">Screen is black</span> : null}
            {live.isClear ? <span className="text-amber-300">Text cleared</span> : null}
          </div>
        </section>

        <section className="flex min-h-0 flex-col gap-3">
          <div className="flex flex-1 flex-col rounded-xl border border-white/10 bg-black/30 p-4">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-content-faint">
              Next
            </p>
            <p className="whitespace-pre-wrap text-xl leading-snug text-content-muted">
              {next?.text || 'End of presentation'}
            </p>
            {next?.reference ? (
              <p className="mt-2 text-sm text-accent-300">{next.reference}</p>
            ) : null}
          </div>

          <div className="overflow-hidden rounded-xl border border-white/10">
            <div className="aspect-video w-full">
              <SlideStage slide={current} isBlack={live.isBlack} isClear={live.isClear} />
            </div>
          </div>
        </section>
      </main>

      {live.stageNotes ? (
        <footer className="border-t border-white/10 px-6 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-content-faint">
            Notes
          </p>
          <p className="whitespace-pre-wrap text-sm text-content-muted">{live.stageNotes}</p>
        </footer>
      ) : null}
    </div>
  );
}

/** Digital clock, updates once per second without re-rendering the slide areas. */
function StageClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-1.5">
      <Clock size={16} className="text-accent-400" />
      <div className="text-right">
        <p className="font-mono text-lg font-bold leading-none">
          {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </p>
        <p className="text-[10px] uppercase tracking-wider text-content-faint">
          {now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
        </p>
      </div>
    </div>
  );
}
