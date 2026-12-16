/** Counts hits per key in fixed windows. Held in memory only, so nothing about visitors is stored. */
export function createRateLimiter(limit: number, windowMs: number, maxKeys = 20_000) {
  let hits = new Map<string, number>();
  let windowStart = 0;
  return (key: string, now = Date.now()): boolean => {
    if (now - windowStart >= windowMs || hits.size >= maxKeys) {
      hits = new Map();
      windowStart = now;
    }
    const n = (hits.get(key) ?? 0) + 1;
    hits.set(key, n);
    return n <= limit;
  };
}
