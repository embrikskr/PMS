/**
 * Tilgang for Fjordly-ansatte (plattformadmin), ikke for kundenes egne admin-roller.
 * Lokalt er det åpent. I produksjon kreves FJORDLY_ADMIN_TOKEN som Bearer-token eller
 * informasjonskapselen fj_admin, til innloggingen har en egen plattformadmin-rolle.
 */
import { timingSafeEqual } from "node:crypto";
import { UnauthorizedError } from "@/lib/payments/auth";

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function requirePlatformAdmin(req?: Request): Promise<{ id: string }> {
  if (process.env.NODE_ENV !== "production") return { id: "dev-admin" };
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
