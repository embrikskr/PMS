/**
 * Signatur på webhooks: `Northguest-Signature: t=<unix-sekunder>,v1=<hmac-sha256 av "t.innhold">`.
 * Mottakeren regner ut det samme med hemmeligheten sin og avviser gamle tidspunkt.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const SIGNATURE_HEADER = "northguest-signature";

const mac = (secret: string, t: number, body: string) => createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");

export function sign(secret: string, body: string, now = Date.now()): string {
  const t = Math.floor(now / 1000);
  return `t=${t},v1=${mac(secret, t, body)}`;
}

/** Samme sjekk som vi ber kundene gjøre (brukes i testene, og vises i dokumentasjonen). */
export function verify(secret: string, body: string, header: string, now = Date.now(), toleranceSeconds = 300): boolean {
  const m = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(header);
  if (!m || Math.abs(now / 1000 - Number(m[1])) > toleranceSeconds) return false;
  return timingSafeEqual(Buffer.from(m[2], "hex"), Buffer.from(mac(secret, Number(m[1]), body), "hex"));
}
