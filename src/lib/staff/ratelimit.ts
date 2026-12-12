/**
 * Enkel rate limit i minnet (per serverinstans) for de åpne vaskeapp-rutene.
 * Glidende vindu per nøkkel (IP og/eller token-hash). Godt nok mot gjetting og løpske klienter;
 * bak flere instanser blir grensen tilsvarende høyere.
 */
const g = globalThis as unknown as { __fjordlyStaffHits?: Map<string, number[]> };
const hits = (): Map<string, number[]> => (g.__fjordlyStaffHits ??= new Map<string, number[]>());

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}

/** true = over grensen (avvis). */
export function tooMany(key: string, max: number, windowMs = 60_000, now = Date.now()): boolean {
  const map = hits();
  const list = (map.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  map.set(key, list);
  // Rydd av og til så kartet ikke vokser uten grense.
  if (map.size > 5000) for (const [k, v] of map) if (v.every((t) => now - t >= windowMs)) map.delete(k);
  return list.length > max;
}

/** Kun for tester. */
export function resetRateLimit() {
  g.__fjordlyStaffHits = undefined;
}
