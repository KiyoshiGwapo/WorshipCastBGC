/** Caps how often a crashed window is brought back, so a broken one cannot loop all service. */
export class RestartLimiter {
  private restarts: number[] = [];

  constructor(
    private readonly max = 3,
    private readonly windowMs = 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  /** True if another restart is allowed; it is counted. */
  tryAcquire(): boolean {
    const time = this.now();
    this.restarts = this.restarts.filter((at) => time - at < this.windowMs);
    if (this.restarts.length >= this.max) return false;
    this.restarts.push(time);
    return true;
  }

  reset(): void {
    this.restarts = [];
  }
}
