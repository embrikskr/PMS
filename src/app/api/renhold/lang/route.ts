import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isStaffLang, STAFF_LANG_COOKIE } from "@/lib/staff/i18n";
import { clientIp, tooMany } from "@/lib/staff/ratelimit";
import { STAFF_COOKIE, setStaffLanguage, staffSession } from "@/lib/staff/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Språkvalg i vaskeappen: huskes i cookie, og på vaskeren når lenken er gyldig. */
export async function POST(req: Request) {
  if (tooMany(`renhold-lang:${clientIp(req)}`, 30)) return NextResponse.json({ error: "For mange forsøk" }, { status: 429 });
  const { lang } = (await req.json().catch(() => ({}))) as { lang?: string };
  if (!isStaffLang(lang)) return NextResponse.json({ error: "Ukjent språk" }, { status: 400 });
  const session = await staffSession((await cookies()).get(STAFF_COOKIE)?.value);
  if (session) await setStaffLanguage(session, lang);
  const res = NextResponse.json({ ok: true, lang });
  res.cookies.set(STAFF_LANG_COOKIE, lang, { path: "/", maxAge: 365 * 86400, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  return res;
}
