import { NextResponse } from "next/server";
import { STAFF_LANG_COOKIE } from "@/lib/staff/i18n";
import { clientIp, tooMany } from "@/lib/staff/ratelimit";
import { STAFF_COOKIE, STAFF_COOKIE_DAYS, staffSession } from "@/lib/staff/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Inngangen til vaskeappen: /renhold/k/<token>. Tokenet sjekkes mot hashen på vasker-raden,
 * legges i en HttpOnly-cookie og tas ut av adressen, så det ikke blir liggende i historikk,
 * skjermbilder eller Referer. Ugyldig eller tilbaketrukket lenke gir «Lenken virker ikke».
 */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const home = new URL("/renhold", req.url);
  const headers = { "Referrer-Policy": "no-referrer", "Cache-Control": "no-store" };
  // Mot gjetting av lenker: få forsøk per IP.
  if (tooMany(`renhold-link:${clientIp(req)}`, 15)) return new NextResponse("For mange forsøk. Prøv igjen om litt.", { status: 429, headers });
  const session = await staffSession(token);
  const res = NextResponse.redirect(home, { status: 303, headers });
  const secure = process.env.NODE_ENV === "production";
  if (!session) {
    res.cookies.set(STAFF_COOKIE, "", { path: "/", maxAge: 0, httpOnly: true, sameSite: "lax", secure });
    return res;
  }
  res.cookies.set(STAFF_COOKIE, token, { path: "/", maxAge: STAFF_COOKIE_DAYS * 86400, httpOnly: true, sameSite: "lax", secure });
  res.cookies.set(STAFF_LANG_COOKIE, session.lang, { path: "/", maxAge: 365 * 86400, sameSite: "lax", secure });
  return res;
}
