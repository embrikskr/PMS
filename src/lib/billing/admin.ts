/**
 * Tilgang for plattformens egne ansatte (plattformadmin), ikke for kundenes admin-roller.
 * Krever FJORDLY_ADMIN_TOKEN (minst 24 tegn) som Bearer-token eller informasjonskapselen fj_admin
 * (settes på /admin/logg-inn). Uten token satt er /admin og /api/admin stengt.
 * Eneste unntak: ren demo, der Supabase ikke er satt opp (ingen ekte kunder eller data), demo-
 * innlogging er lov og det ikke er lagt inn noe token. NODE_ENV alene åpner aldri admin: en
 * utviklingsserver koblet til den ekte databasen skal også kreve token.
 */
import { timingSafeEqual } from "node:crypto";
import { demoAuthAllowed } from "@/lib/demo-mode";
import { UnauthorizedError } from "@/lib/payments/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Ren funksjon (for tester): er admin åpent uten token? */
export function adminOpenFor(opts: { supabaseConfigured: boolean; demoAllowed: boolean; token: string | undefined }): boolean {
  return !opts.supabaseConfigured && opts.demoAllowed && !opts.token;
}

/** Er admin åpent uten token (bare demo uten database og uten token)? */
export function adminOpenLocally(): boolean {
  return adminOpenFor({ supabaseConfigured: isSupabaseConfigured, demoAllowed: demoAuthAllowed(), token: process.env.FJORDLY_ADMIN_TOKEN });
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
  if (!given || !safeEqual(given, token)) throw new UnauthorizedError("Kun for Northguest-admin");
  return { id: "platform-admin" };
}
