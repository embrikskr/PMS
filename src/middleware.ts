import { NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { siteRewrite } from "@/lib/site/host";
import { LOCALE_COOKIE, defaultLocale, isLocale } from "@/i18n/config";
import { isBot, localeForCountry } from "@/i18n/geo";
import { LOCALE_HEADER, isTranslatedPath, localizedPath, resolveLocaleRoute } from "@/i18n/routing";

/** Samme forespørsel med endrede hoder (sendes videre til sidene). */
function withHeaders(request: NextRequest, change: (h: Headers) => void): NextRequest {
  const h = new Headers(request.headers);
  change(h);
  return new NextRequest(request, { headers: h });
}

export async function middleware(request: NextRequest) {
  // Språkhodet settes bare her. Kommer det utenfra, fjernes det.
  let req = request;
  if (req.headers.has(LOCALE_HEADER)) req = withHeaders(req, (h) => h.delete(LOCALE_HEADER));

  // Vertenes nettsider (underdomene eller eget domene) går først, inkludert /robots.txt og /sitemap.xml.
  const site = siteRewrite(req);
  if (site) return site;
  if (req.headers.has("x-site-base")) req = withHeaders(req, (h) => h.delete("x-site-base"));

  // Markedssidene: norsk uten prefiks, /sv, /da, /fi og /en skrives om til samme side med språket i et hode.
  const route = resolveLocaleRoute(req.nextUrl.pathname);
  if (route.kind === "redirect") {
    const url = req.nextUrl.clone();
    url.pathname = route.path;
    return NextResponse.redirect(url, 308);
  }
  if (!route.locale) return updateSession(req);

  // Adresse uten språk (/, /priser): send besøkende til sitt språk. Eget valg (cookie) går foran landet.
  if (route.kind === "marketing" && req.method === "GET" && isTranslatedPath(req.nextUrl.pathname)) {
    const chosen = req.cookies.get(LOCALE_COOKIE)?.value;
    const want = isLocale(chosen)
      ? chosen
      : isBot(req.headers.get("user-agent"))
        ? null
        : localeForCountry(req.headers.get("x-vercel-ip-country") ?? process.env.GEO_TEST_COUNTRY, req.headers.get("accept-language"));
    if (want && want !== defaultLocale) {
      const url = req.nextUrl.clone();
      url.pathname = localizedPath(req.nextUrl.pathname, want);
      return NextResponse.redirect(url, 307);
    }
  }

  const locale = route.locale;
  const localized = withHeaders(req, (h) => h.set(LOCALE_HEADER, locale));
  const session = await updateSession(localized);
  if (route.kind !== "rewrite" || session.headers.has("location")) return session;

  // Omskriving som beholder det updateSession gjorde: fornyede cookies inn til siden og ut til nettleseren.
  const url = localized.nextUrl.clone();
  url.pathname = route.path;
  const res = NextResponse.rewrite(url, { request: { headers: localized.headers } });
  session.headers.forEach((value, key) => {
    if (key !== "set-cookie" && !key.startsWith("x-middleware-")) res.headers.set(key, value);
  });
  session.cookies.getAll().forEach((c) => res.cookies.set(c));
  return res;
}

export const config = {
  matcher: [
    // Alt unntatt statiske filer, bilder og offentlige API-webhooks.
    // .txt og .xml er med, slik at vertenes /robots.txt og /sitemap.xml kan skrives om til /s/<nøkkel>/...
    "/((?!_next/static|_next/image|favicon.ico|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
  ],
};
