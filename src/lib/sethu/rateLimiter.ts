/** Sliding window. Sethu allows about 60 requests/minute/team; we stay below it. */
export class RateLimiter {
  private stamps: number[] = [];
  private max: number;
  private windowMs: number;
  constructor(max = 45, windowMs = 60_000) {
    this.max = max;
    this.windowMs = windowMs;
  }
  async acquire(): Promise<void> {
    for (;;) {
      const now = Date.now();
      this.stamps = this.stamps.filter((t) => now - t < this.windowMs);
      if (this.stamps.length < this.max) {
        this.stamps.push(now);
        return;
      }
      await new Promise((r) => setTimeout(r, this.windowMs - (now - this.stamps[0]) + 10));
    }
  }
}
