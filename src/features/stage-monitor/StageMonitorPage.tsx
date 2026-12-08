import { Clock, Monitor, MonitorPlay, Send, Wifi } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/common/Button';
import { PageHeader } from '@/components/common/PageHeader';
import { SlideStage } from '@/components/common/SlideStage';
import { api } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';
import { useLiveStore } from '@/stores/presentation-store';
import { useSettingsStore } from '@/stores/settings-store';

/**
 * Operator controls for the stage confidence monitor.
 *
 * The monitor itself is a separate full-window surface (Projector → stage window, or
 * the LAN page at /stage). This page previews it and sends alerts/notes.
 */
export function StageMonitorPage() {
  const live = useLiveStore((state) => state.live);
  const setStageMessage = useLiveStore((state) => state.setStageMessage);
  const setStageNotes = useLiveStore((state) => state.setStageNotes);
  const network = useSettingsStore((state) => state.network);
  const [message, setMessage] = useState(live.stageMessage);
  const [notes, setNotes] = useState(live.stageNotes);

  useEffect(() => {
    setMessage(live.stageMessage);
    setNotes(live.stageNotes);
  }, [live.stageMessage, live.stageNotes]);

  const current = live.slides[live.index] ?? null;
  const next = live.slides[live.index + 1] ?? null;

  const openWindow = async () => {
    try {
      await api.projector.openStageWindow();
      toast.success('Stage monitor window opened.');
    } catch (error) {
      toast.error(errorMessage(error, 'The stage monitor window could not be opened.'));
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title="Stage monitor"
        subtitle="High-contrast lyrics for worship leaders and stage personnel"
        actions={
          <>
            <Button
              size="sm"
              variant="secondary"
              icon={<Monitor size={14} />}
              onClick={() => void openWindow()}
            >
              Open stage window
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={<MonitorPlay size={14} />}
              disabled={!network?.stageUrl}
              onClick={() => {
                if (network?.stageUrl) {
                  void api.app.openExternalLink(network.stageUrl).catch((error: unknown) => {
                    toast.error(errorMessage(error, 'The stage page could not be opened.'));
                  });
                }
              }}
            >
              Open LAN page
            </Button>
          </>
        }
      />

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="mx-auto grid max-w-6xl gap-4 lg:grid-cols-[1.4fr_1fr]">
          <section className="flex flex-col gap-3">
            <div className="overflow-hidden rounded-xl border border-white/[0.06] bg-surface-950">
              <div className="border-b border-white/10 px-4 py-2">
                <div className="flex items-center justify-between">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-300">
                      Stage preview
                    </p>
                    <p className="truncate text-sm font-semibold text-white">
                      {live.sourceTitle || 'No content loaded'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-white/60">
                    <span className="flex items-center gap-1">
                      <Clock size={11} />
                      {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span>
                      {live.slides.length > 0 ? `${live.index + 1} / ${live.slides.length}` : '—'}
                    </span>
                  </div>
                </div>
              </div>

              {live.stageMessage ? (
                <div className="bg-amber-400 px-3 py-1.5 text-xs font-semibold text-surface-950">
                  {live.stageMessage}
                </div>
              ) : null}

              <div className="grid gap-2 p-2 sm:grid-cols-[1.6fr_1fr]">
                <div className="rounded-lg border border-white/10 bg-black/40 p-2">
                  <p className="mb-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-white/40">
                    Now
                  </p>
                  <p className="min-h-[60px] whitespace-pre-wrap text-sm font-semibold leading-snug text-white">
                    {current?.text || '—'}
                  </p>
                </div>
                <div className="rounded-lg border border-white/10 bg-black/20 p-2">
                  <p className="mb-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-white/40">
                    Next
                  </p>
                  <p className="min-h-[60px] whitespace-pre-wrap text-[13px] leading-snug text-white/60">
                    {next?.text || '—'}
                  </p>
                </div>
              </div>

              {live.stageNotes ? (
                <div className="border-t border-white/10 px-3 py-2 text-[11px] text-content-muted">
                  Notes: {live.stageNotes}
                </div>
              ) : null}
            </div>

            <div className="overflow-hidden rounded-xl border border-white/[0.06]">
              <div className="aspect-video w-full bg-black">
                <SlideStage slide={live.isBlack || live.isClear ? null : current} />
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <div className="card space-y-2 p-4">
              <h2 className="text-sm font-semibold">Stage alert</h2>
              <p className="text-[11px] text-content-muted">
                Shown as a banner on every stage monitor instantly.
              </p>
              <textarea
                className="input"
                rows={2}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="e.g. Microphone 2 is muted"
              />
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="primary"
                  icon={<Send size={13} />}
                  onClick={() => void setStageMessage(message)}
                >
                  Send alert
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!live.stageMessage}
                  onClick={() => {
                    setMessage('');
                    void setStageMessage('');
                  }}
                >
                  Clear
                </Button>
              </div>
            </div>

            <div className="card space-y-2 p-4">
              <h2 className="text-sm font-semibold">Worship leader notes</h2>
              <textarea
                className="input"
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Order reminders, key changes, who prays…"
              />
              <Button size="sm" variant="secondary" onClick={() => void setStageNotes(notes)}>
                Save notes
              </Button>
            </div>

            <div className="card space-y-1 p-4 text-[11px] text-content-muted">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-content">
                <Wifi size={13} /> LAN stage page
              </p>
              <p className="break-all text-content">{network?.stageUrl ?? 'Server is stopped'}</p>
              <p>
                Open this address on a tablet connected to the same Wi-Fi. It is read-only, so it
                cannot change what is projected.
              </p>
              {network?.addresses.length ? (
                <p className="text-content-faint">Addresses: {network.addresses.join(', ')}</p>
              ) : null}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
