/**
 * Tilgang for plattformens egne ansatte (plattformadmin), ikke for kundenes admin-roller.
 * Åpent bare i lokal utvikling (NODE_ENV !== production). Ellers kreves FJORDLY_ADMIN_TOKEN
 * (minst 24 tegn) som Bearer-token eller informasjonskapselen fj_admin (settes på
 * /admin/logg-inn). Uten token satt er /admin og /api/admin stengt.
 */
import { timingSafeEqual } from "node:crypto";
import { UnauthorizedError } from "@/lib/payments/auth";

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Er admin åpent uten token (bare lokal utvikling)? */
export function adminOpenLocally(): boolean {
  return process.env.NODE_ENV !== "production";
}

export function adminTokenMatches(given: string): boolean {
  const token = process.env.FJORDLY_ADMIN_TOKEN ?? "";
  return token.length >= 24 && given.length > 0 && safeEqual(given, token);
}

export async function requirePlatformAdmin(req?: Request): Promise<{ id: string }> {
  if (adminOpenLocally()) return { id: "dev-admin" };
  const token = process.env.FJORDLY_ADMIN_TOKEN ?? "";
  if (token.length < 24) throw new UnauthorizedError("Admin er ikke satt opp");
  let given = req?.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!given) {
    const { cookies } = await import("next/headers");
    given = (await cookies()).get("fj_admin")?.value ?? "";
  }
  if (!given || !safeEqual(given, token)) throw new UnauthorizedError("Kun for Fjordly-admin");
  return { id: "platform-admin" };
}
