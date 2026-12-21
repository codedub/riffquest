/**
 * Look-ahead scheduler (the "tale of two clocks" pattern): a JS timer wakes every
 * 25 ms and hands anything due in the next 150 ms to Web Audio with an exact
 * audio-clock start time. Timing stays sample-accurate even if the main thread
 * is briefly busy, and stopping cancels everything not yet scheduled.
 */
export interface ScheduledItem {
  /** Audio clock time in ms. */
  at: number;
  run: (atMs: number) => void;
}

export class LookaheadScheduler {
  private items: ScheduledItem[];
  private i = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly now: () => number,
    items: ScheduledItem[],
    private readonly horizonMs = 150,
  ) {
    this.items = [...items].sort((a, b) => a.at - b.at);
  }

  start(): void {
    this.tick();
    this.timer = setInterval(() => this.tick(), 25);
  }

  tick(): void {
    const horizon = this.now() + this.horizonMs;
    while (this.i < this.items.length && this.items[this.i].at <= horizon) {
      const item = this.items[this.i++];
      item.run(item.at);
    }
    if (this.i >= this.items.length) this.stop();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  get done(): boolean {
    return this.i >= this.items.length;
  }
}
