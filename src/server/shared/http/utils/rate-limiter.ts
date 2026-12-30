const sweepEveryMs = 60_000;

export interface RateLimit {
  name: string;
  limit: number;
  windowMs: number;
}

interface Window {
  count: number;
  endsAt: number;
}

export class RateLimiter {
  private readonly windows = new Map<string, Window>();
  private readonly held = new Map<string, number>();
  private sweepAt = 0;

  constructor(private readonly clock: () => number) {}

  spend(limit: RateLimit, client: string) {
    const window = this.findWindow(limit, client);
    window.count += 1;
    return window.count <= limit.limit;
  }

  isSpent(limit: RateLimit, client: string) {
    return this.findWindow(limit, client).count >= limit.limit;
  }

  hold(name: string, client: string, limit: number) {
    const key = `${name} ${client}`;
    const count = this.held.get(key) ?? 0;
    if (count >= limit) return undefined;
    this.held.set(key, count + 1);
    let isHeld = true;
    return () => {
      if (!isHeld) return;
      isHeld = false;
      const left = (this.held.get(key) ?? 1) - 1;
      if (left > 0) this.held.set(key, left);
      else this.held.delete(key);
    };
  }

  private findWindow({ name, windowMs }: RateLimit, client: string) {
    const now = this.clock();
    this.sweep(now);
    const key = `${name} ${client}`;
    const open = this.windows.get(key);
    if (open && now < open.endsAt) return open;
    const window = { count: 0, endsAt: now + windowMs };
    this.windows.set(key, window);
    return window;
  }

  private sweep(now: number) {
    if (now < this.sweepAt) return;
    this.sweepAt = now + sweepEveryMs;
    for (const [key, { endsAt }] of this.windows) {
      if (now >= endsAt) this.windows.delete(key);
    }
  }
}
