/**
 * Enkel minnebasert begrensning per bruker (glidende vindu). Holder for én
 * server-instans; bytt til Redis/Upstash eller database ved flere instanser.
 */
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = Number(process.env.AI_RATE_LIMIT_PER_MIN || 30);

const g = globalThis as unknown as { __aiRateHits?: Map<string, number[]> };
const hits = (g.__aiRateHits ??= new Map<string, number[]>());

export function checkRateLimit(key: string): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(key, recent);
    return { ok: false, retryAfterSec: Math.ceil((WINDOW_MS - (now - recent[0])) / 1000) };
  }
  recent.push(now);
  hits.set(key, recent);
  return { ok: true, retryAfterSec: 0 };
}
