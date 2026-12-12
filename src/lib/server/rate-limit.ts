/**
 * Enkel sperre per nøkkel (vanligvis IP) i minnet: maks `limit` kall per `windowMs`.
 * Holder mot enkel skraping og gjetting. På flere serverinstanser teller hver instans for seg,
 * så dette er et gulv, ikke en garanti. Samme mønster som src/lib/leads/rate-limit.ts.
 */
import { NextResponse } from "next/server";

const g = globalThis as unknown as { __fjRateHits?: Map<string, number[]> };
const hits = (g.__fjRateHits ??= new Map<string, number[]>());

export interface RateRule {
  /** Navn på sperren, så ulike ruter ikke deler teller. */
  bucket: string;
  limit: number;
  windowMs: number;
}

/** Offentlige ruter med uuid i adressen (betalingsside, kvittering). Romslig nok for vanlig bruk og polling. */
export const PUBLIC_READ: Omit<RateRule, "bucket"> = { limit: 120, windowMs: 60_000 };
/** Offentlige ruter som starter noe hos en betalingsleverandør. */
export const PUBLIC_ACTION: Omit<RateRule, "bucket"> = { limit: 20, windowMs: 60_000 };

export function allowRequest(key: string, rule: RateRule, now = Date.now()): boolean {
  const k = `${rule.bucket}:${key}`;
  const recent = (hits.get(k) ?? []).filter((t) => now - t < rule.windowMs);
  if (recent.length >= rule.limit) {
    hits.set(k, recent);
    return false;
  }
  recent.push(now);
  hits.set(k, recent);
  // Rydd så kartet ikke vokser uten grense.
  if (hits.size > 10_000) {
    for (const [name, v] of hits) if (!v.some((t) => now - t < rule.windowMs)) hits.delete(name);
    if (hits.size > 10_000) hits.clear();
  }
  return true;
}

export function resetRateLimits() {
  hits.clear();
}

/** IP-adressen bak proxy (Vercel setter x-forwarded-for). */
export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "ukjent";
}

/** Gir et 429-svar når grensen er nådd, ellers null. */
export function rateLimited(req: Request, rule: RateRule): Response | null {
  if (allowRequest(clientIp(req), rule)) return null;
  return NextResponse.json(
    { error: "For mange forespørsler. Vent litt og prøv igjen.", code: "rate_limited" },
    { status: 429, headers: { "Retry-After": String(Math.ceil(rule.windowMs / 1000)) } },
  );
}
