/** Felles for de åpne vaskeapp-rutene (/api/renhold/**): sesjon fra cookie, rate limit, oversatte feil. */
import { NextResponse } from "next/server";
import { CabinError } from "@/lib/cabin/service";
import { reportError } from "@/lib/observability";
import { pickStaffLang, st, STAFF_LANG_COOKIE, type StaffLang } from "./i18n";
import { clientIp, tooMany } from "./ratelimit";
import { STAFF_COOKIE, StaffError, staffSession, type StaffSession } from "./service";

function cookie(req: Request, name: string): string | null {
  const raw = req.headers.get("cookie") ?? "";
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

/** Skriveforespørsler må komme fra vår egen side (cookien er SameSite=Lax; dette er belte og seler). */
function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function staffRoute(
  req: Request,
  opts: { max?: number; maxBytes?: number },
  handler: (s: StaffSession, lang: StaffLang) => Promise<unknown>,
): Promise<Response> {
  let lang = pickStaffLang(cookie(req, STAFF_LANG_COOKIE));
  const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
  try {
    const ip = clientIp(req);
    if (tooMany(`renhold-ip:${ip}`, opts.max ?? 120)) return fail(429, st(lang, "errTooMany"));
    if (!sameOrigin(req)) return fail(403, st(lang, "errLink"));
    if (Number(req.headers.get("content-length") ?? 0) > (opts.maxBytes ?? 4_500_000)) return fail(413, st(lang, "errPhotoTooBig"));
    const token = cookie(req, STAFF_COOKIE);
    const session = await staffSession(token);
    if (!session) {
      // Feil token teller strengere, så lenker ikke kan gjettes via API-et.
      if (tooMany(`renhold-bad:${ip}`, 15)) return fail(429, st(lang, "errTooMany"));
      return fail(401, st(lang, "errLink"));
    }
    lang = session.lang;
    if (tooMany(`renhold-cleaner:${session.cleanerId}`, opts.max ?? 120)) return fail(429, st(lang, "errTooMany"));
    return NextResponse.json(await handler(session, lang), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof StaffError) return fail(err.status, st(lang, err.key, err.vars));
    if (err instanceof CabinError) return fail(err.status, st(lang, "errGeneric"));
    await reportError(err, { area: "other" });
    return fail(500, st(lang, "errGeneric"));
  }
}
