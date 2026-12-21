// shortcut: in-memory, per server instance — move to a shared store (Redis/Upstash) before multi-instance prod (S9).
const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

/** Returns true when `key` exceeded `max` attempts within the window. */
export function isRateLimited(key: string, max = 10, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 10_000) hits.clear(); // bound memory
  return recent.length > max;
}
