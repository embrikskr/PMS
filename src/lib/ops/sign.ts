/**
 * Signerte lenker uten innlogging (renholder-appen, gjestens tilleggsbestilling).
 * HMAC-SHA256 med FJORDLY_LINK_SECRET. Lenkene utløper, og kan ikke endres uten å bli ugyldige.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

function secret(): string {
  const s = process.env.FJORDLY_LINK_SECRET ?? "";
  if (s.length >= 24) return s;
  if (process.env.NODE_ENV === "production" && process.env.FJORDLY_ALLOW_DEMO_AUTH !== "on") {
    throw new Error("FJORDLY_LINK_SECRET må være satt (minst 24 tegn)");
  }
  return "fjordly-demo-lenkehemmelighet-ikke-for-produksjon";
}

const mac = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url").slice(0, 32);

/** Lager token for `purpose` (f.eks. "staff", "addons") og en verdi, gyldig i `days` dager. */
export function signLink(purpose: string, value: string, days: number, now = Date.now()): string {
  const exp = Math.floor(now / 1000) + Math.round(days * 86400);
  const body = Buffer.from(JSON.stringify({ p: purpose, v: value, e: exp })).toString("base64url");
  return `${body}.${mac(body)}`;
}

/** Returnerer verdien, eller null hvis tokenet er ugyldig, utløpt eller laget for noe annet. */
export function verifyLink(purpose: string, token: string | null | undefined, now = Date.now()): string | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const want = Buffer.from(mac(body));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const { p, v, e } = JSON.parse(Buffer.from(body, "base64url").toString()) as { p: string; v: string; e: number };
    if (p !== purpose || e * 1000 < now) return null;
    return v;
  } catch {
    return null;
  }
}
