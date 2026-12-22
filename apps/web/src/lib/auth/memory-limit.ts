export const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

/** Per-instance fallback (and unit-tested logic): true when `key` exceeded `max` attempts within the window. */
export function memoryLimited(key: string, max = 10, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 10_000) hits.clear(); // bound memory
  return recent.length > max;
}
