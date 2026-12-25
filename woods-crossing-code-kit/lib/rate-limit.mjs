/** A small fixed-window limit for each visitor address, for the web server's own pages. */
export function createRateLimit({ max, windowMs = 60_000, now = Date.now, maxKeys = 10_000 }) {
  const seen = new Map();
  return function allow(key) {
    const at = now();
    let entry = seen.get(key);
    if (!entry || at - entry.start >= windowMs) {
      // Memory stays bounded however many addresses arrive.
      if (seen.size >= maxKeys) seen.delete(seen.keys().next().value);
      entry = { start: at, count: 0 };
      seen.set(key, entry);
    }
    return (entry.count += 1) <= max;
  };
}
