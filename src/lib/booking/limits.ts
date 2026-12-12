import { createHash } from "node:crypto";

/** Enkel glidende begrensning i minnet (per serverprosess). Holder til vi trenger noe delt. */
const g = globalThis as unknown as { __bookingRate?: Map<string, number[]> };
const hits: Map<string, number[]> = (g.__bookingRate ??= new Map<string, number[]>());

/** Registrerer et forsøk og sier om grensen er passert. */
export function overLimit(key: string, max: number, windowMs: number, now = Date.now()): boolean {
  const list: number[] = (hits.get(key) ?? []).filter((t: number) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < 3_600_000)) hits.delete(k);
  return list.length > max;
}

export function resetLimits() {
  hits.clear();
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}

/** Vi lagrer aldri IP-adressen i klartekst på reservasjonen. */
export function hashIp(ip: string): string {
  return createHash("sha256").update(`${process.env.CRON_SECRET ?? "fjordly"}:${ip}`).digest("hex").slice(0, 32);
}

/** Samtidige ubetalte reservasjoner som tillates. Hindrer at noen sperrer en hel kalender. */
export const MAX_ACTIVE_HOLDS = { perIp: 2, perEmail: 2, perListing: 4, perOrganization: 15 };
