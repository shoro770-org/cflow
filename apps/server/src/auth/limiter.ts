// In-memory counters on the single instance (ADR 0022 "Throttling"); they reset on restart.
export interface Limit {
  max: number;
  windowMs: number;
}

export class Limiter {
  private readonly hits = new Map<string, number[]>();
  private readonly blockedUntil = new Map<string, number>();

  /** Records one attempt. Returns the seconds to wait when the limit is exceeded, otherwise 0. */
  hit(key: string, limit: Limit, now: number, blockMs = 0): number {
    const blocked = this.blockedUntil.get(key) ?? 0;
    if (blocked > now) return Math.ceil((blocked - now) / 1000);
    const recent = (this.hits.get(key) ?? []).filter((time) => time > now - limit.windowMs);
    recent.push(now);
    this.hits.set(key, recent);
    if (recent.length > limit.max) {
      const until = blockMs > 0 ? now + blockMs : (recent[0] ?? now) + limit.windowMs;
      this.blockedUntil.set(key, until);
      return Math.ceil((until - now) / 1000);
    }
    return 0;
  }
}
