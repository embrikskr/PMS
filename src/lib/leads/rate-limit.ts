/**
 * Enkel sperre per IP i minnet: maks `limit` innsendinger per `windowMs`.
 * Holder mot enkel spam. På flere serverinstanser teller hver instans for seg.
 */
const g = globalThis as unknown as { __leadHits?: Map<string, number[]> };
const hits = (g.__leadHits ??= new Map<string, number[]>());

export const LEAD_LIMIT = 5;
export const LEAD_WINDOW_MS = 10 * 60 * 1000;

export function allowLead(ip: string, now = Date.now(), limit = LEAD_LIMIT, windowMs = LEAD_WINDOW_MS): boolean {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  // Rydd så kartet ikke vokser uten grense.
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  }
  return true;
}

export function resetLeadLimits() {
  hits.clear();
}

/** IP-adressen bak proxy (Vercel setter x-forwarded-for). */
export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "ukjent";
}
