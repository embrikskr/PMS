// Rollen til innlogget bruker, mellomlagret i en signert cookie så middleware slipper et
// databasekall per forespørsel. Bare en rutevakt: RLS i databasen er den egentlige sperren.
// Kjører i edge-runtime (Web Crypto), ingen Node-avhengigheter.

import { parseRole, type Role } from "@/lib/permissions";

export const ROLE_COOKIE = "fj_role";
/** Rolleendringer slår gjennom i rutevakten senest etter dette. */
export const ROLE_COOKIE_TTL_SECONDS = 300;

export type MembershipRow = { organization_id: string; role: string };
export type ActiveRole = { orgId: string; role: Role };

/**
 * Samme valg som getCurrentOrg(): cookien "fj_org" hvis gyldig, ellers profilens standard,
 * ellers første medlemskap. Null uten medlemskap.
 */
export function pickActiveRole(rows: MembershipRow[], preferredOrg?: string | null, defaultOrg?: string | null): ActiveRole | null {
  if (rows.length === 0) return null;
  const preferred = preferredOrg || defaultOrg;
  const active = rows.find((r) => r.organization_id === preferred) ?? rows[0];
  // Ukjent rolle (ny enum-verdi) behandles som den mest begrensede.
  return { orgId: active.organization_id, role: parseRole(active.role) ?? "cleaner" };
}

/** Nøkkel for signering. Uten nøkkel mellomlagres ikke rollen (da slås den opp hver gang). */
export function roleCookieSecret(): string | null {
  return process.env.ROLE_COOKIE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.CRON_SECRET || null;
}

async function sign(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(payload)));
  return Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
}

function sameString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Format: userId.orgId.rolle.utløp(sek).signatur. UUID-er og rollenavn har ikke punktum. */
export async function encodeRoleCookie(userId: string, active: ActiveRole, secret: string, nowMs = Date.now()): Promise<string> {
  const exp = Math.floor(nowMs / 1000) + ROLE_COOKIE_TTL_SECONDS;
  const payload = [userId, active.orgId, active.role, exp].join(".");
  return `${payload}.${await sign(payload, secret)}`;
}

/**
 * Leser cookien. Null hvis den mangler, er utløpt, er signert feil, gjelder en annen bruker,
 * eller brukeren har byttet organisasjon (fj_org) siden den ble laget.
 */
export async function decodeRoleCookie(
  value: string | undefined,
  secret: string,
  expect: { userId: string; preferredOrg?: string | null },
  nowMs = Date.now(),
): Promise<ActiveRole | null> {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 5) return null;
  const [userId, orgId, roleRaw, expRaw, mac] = parts;
  const role = parseRole(roleRaw);
  const exp = Number(expRaw);
  if (!role || !Number.isFinite(exp) || exp * 1000 <= nowMs) return null;
  if (userId !== expect.userId) return null;
  if (expect.preferredOrg && expect.preferredOrg !== orgId) return null;
  const good = await sign([userId, orgId, roleRaw, expRaw].join("."), secret);
  return sameString(mac, good) ? { orgId, role } : null;
}
