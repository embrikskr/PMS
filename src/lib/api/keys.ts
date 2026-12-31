/** API-nøkler og tilganger. Selve nøkkelen vises én gang; databasen har bare sha256 av den. */
import { createHash, randomBytes } from "node:crypto";

export const RESOURCES = ["properties", "calendar", "bookings", "guests", "tasks"] as const;
export type Resource = (typeof RESOURCES)[number];
export type Scope = `${Resource}:${"read" | "write"}`;
export const SCOPES: Scope[] = RESOURCES.flatMap((r) => [`${r}:read`, `${r}:write`] as Scope[]);

const KEY_PREFIX = "ng_live_";
const KEY_SHAPE = /^ng_live_[A-Za-z0-9_-]{43}$/;

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

export function generateKey() {
  const key = KEY_PREFIX + randomBytes(32).toString("base64url");
  return { key, hash: hashKey(key), prefix: key.slice(0, KEY_PREFIX.length + 4) };
}

export const generateWebhookSecret = () => `whsec_${randomBytes(32).toString("base64url")}`;

/** Nøkkelen fra `Authorization: Bearer ng_live_...`. Null hvis den mangler eller har feil form. */
export function keyFromHeader(header: string | null): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec(header ?? "");
  return m && KEY_SHAPE.test(m[1]) ? m[1] : null;
}

/** Skrivetilgang gir også lesetilgang. */
export function hasScope(scopes: readonly string[], needed: Scope): boolean {
  return scopes.includes(needed) || (needed.endsWith(":read") && scopes.includes(needed.replace(":read", ":write")));
}

/** Rydder valget fra dashbordet: bare kjente tilganger, i fast rekkefølge. */
export const cleanScopes = (input: readonly string[]): Scope[] => SCOPES.filter((s) => input.includes(s));
