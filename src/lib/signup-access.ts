import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Personlige registreringslenker for kunder vi har sagt ja til (åpen registrering er skrudd av,
 * se features.openSignup). Lenken lages på /admin/tilgang og gjelder én e-postadresse i 14 dager.
 * Signert med SIGNUP_LINK_SECRET, eller FJORDLY_ADMIN_TOKEN hvis den ikke er satt. Ingenting lagres.
 */
const DAY = 24 * 60 * 60 * 1000;
export const ACCESS_LINK_DAYS = 14;

function secret(): string | null {
  const s = process.env.SIGNUP_LINK_SECRET || process.env.FJORDLY_ADMIN_TOKEN || "";
  return s.length >= 24 ? s : null;
}

/** Kan vi lage og sjekke lenker (er hemmeligheten satt)? */
export const accessLinksConfigured = () => secret() !== null;

const normalize = (email: string) => email.trim().toLowerCase();
const sign = (payload: string, key: string) => createHmac("sha256", key).update(payload).digest("base64url");

export function createAccessToken(email: string, now = Date.now(), days = ACCESS_LINK_DAYS): string | null {
  const key = secret();
  const e = normalize(email);
  if (!key || !e) return null;
  const payload = Buffer.from(JSON.stringify({ e, x: now + days * DAY })).toString("base64url");
  return `${payload}.${sign(`signup:${payload}`, key)}`;
}

/** Gir e-postadressen lenken gjelder for, eller null når den er ugyldig eller utløpt. */
export function readAccessToken(token: string | null | undefined, now = Date.now()): { email: string } | null {
  const key = secret();
  if (!key || !token || token.length > 1000) return null;
  const [payload, mac] = token.split(".");
  if (!payload || !mac) return null;
  const expected = Buffer.from(sign(`signup:${payload}`, key));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { e?: unknown; x?: unknown };
    if (typeof data.e !== "string" || typeof data.x !== "number" || data.x < now) return null;
    return { email: data.e };
  } catch {
    return null;
  }
}

/** Gjelder lenken akkurat denne e-postadressen? */
export function accessTokenAllows(token: string | null | undefined, email: string): boolean {
  const t = readAccessToken(token);
  return t !== null && t.email === normalize(email);
}
