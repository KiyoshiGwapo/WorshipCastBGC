export interface SleepBlocker {
  start(type: 'prevent-display-sleep'): number;
  stop(id: number): unknown;
}

/**
 * Stops Windows blanking the projector during a quiet part of a service, only while the
 * projector is on. Returns a release for shutdown, when status listeners are cleared.
 */
export function keepDisplayAwake(
  blocker: SleepBlocker,
  onStatusChange: (listener: (status: { open: boolean }) => void) => void,
): () => void {
  let id: number | null = null;
  const release = () => {
    if (id === null) return;
    blocker.stop(id);
    id = null;
  };
  onStatusChange((status) => {
    if (!status.open) release();
    else if (id === null) id = blocker.start('prevent-display-sleep');
  });
  return release;
}
