export interface ShutdownDependencies {
  releaseDisplayAwake: () => void;
  network: { stop(): Promise<unknown> };
  backup: { createAutomaticBackup(): unknown };
  database: { close(): void };
}

/** The closing sequence, run once. The backup needs the database still open. */
export function createShutdown(deps: ShutdownDependencies): () => Promise<void> {
  let started = false;
  return async () => {
    if (started) return;
    started = true;
    deps.releaseDisplayAwake();
    try {
      await deps.network.stop();
    } finally {
      deps.backup.createAutomaticBackup();
      deps.database.close();
    }
  };
}
