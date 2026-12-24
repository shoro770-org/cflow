// In-memory counters on the single instance (ADR 0022 "Throttling"); they reset on restart.
export interface Limit {
  max: number;
  windowMs: number;
}

// Whole seconds to wait, rounded up with integer arithmetic (no Math rounding anywhere, ADR 0015).
function secondsUntil(until: number, now: number): number {
  return Number(BigInt(until - now + 999) / 1000n);
}

export class Limiter {
  private readonly hits = new Map<string, number[]>();
  private readonly blockedUntil = new Map<string, number>();

  /**
   * Records one attempt. Returns the seconds to wait when the limit is exceeded, otherwise 0. Without a block, a
   * refused attempt is not recorded: whoever comes back after the stated wait is let in. With a block, it counts.
   */
  hit(key: string, limit: Limit, now: number, blockMs = 0): number {
    const blocked = this.blockedUntil.get(key) ?? 0;
    if (blocked > now) return secondsUntil(blocked, now);
    const recent = (this.hits.get(key) ?? []).filter((time) => time > now - limit.windowMs);
    const refused = recent.length >= limit.max;
    if (refused && blockMs === 0) return secondsUntil((recent[0] ?? now) + limit.windowMs, now);
    recent.push(now);
    this.hits.set(key, recent);
    if (!refused) return 0;
    this.blockedUntil.set(key, now + blockMs);
    return secondsUntil(now + blockMs, now);
  }
}
