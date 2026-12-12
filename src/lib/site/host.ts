/**
 * Utleiernes nettsider på eget underdomene (slug.SITES_DOMAIN) eller eget domene.
 * Middleware skriver om slike forespørsler til /s/<slug>/... (eller /s/<domene>/...).
 * Kjører på edge, så ingen databasekall her.
 */
import { NextResponse, type NextRequest } from "next/server";

const SITES_DOMAIN = (process.env.NEXT_PUBLIC_SITES_DOMAIN || "fjordly.site").toLowerCase();
/** Vår egen app (dashboard og markedsside). Kommaseparert, f.eks. «fjordly.no,www.fjordly.no». */
const APP_HOSTS = (process.env.APP_HOSTS || "").toLowerCase().split(",").map((h) => h.trim()).filter(Boolean);
/** Egne domener skrus på med SITES_CUSTOM_DOMAINS=1 når DNS og Vercel-domener er satt opp. */
const CUSTOM_DOMAINS = process.env.SITES_CUSTOM_DOMAINS === "1";
const RESERVED = new Set(["www", "app", "api", "sites", "admin", "mail"]);
/** Stier som skal gå til appen som vanlig (booking-API, betaling, Next-filer). */
const PASS_THROUGH = /^\/(api|betal|_next|tillegg|verifiser|guide)(\/|$)/;

/** Hvilken nettside (slug eller domene) gjelder denne vertsnavnet? null = vår egen app. */
export function siteKeyForHost(rawHost: string | null): string | null {
  if (!rawHost) return null;
  const host = rawHost.toLowerCase().replace(/:\d+$/, "");
  for (const root of [SITES_DOMAIN, "localhost"]) {
    if (host.endsWith(`.${root}`)) {
      const sub = host.slice(0, -root.length - 1);
      if (!sub.includes(".") && !RESERVED.has(sub) && /^[a-z0-9-]+$/.test(sub)) return sub;
      return null;
    }
  }
  if (!CUSTOM_DOMAINS) return null;
  if (host === SITES_DOMAIN || host === "localhost" || host === "127.0.0.1" || host.endsWith(".vercel.app") || APP_HOSTS.includes(host)) return null;
  return host;
}

export function siteRewrite(request: NextRequest): NextResponse | null {
  const key = siteKeyForHost(request.headers.get("host"));
  if (!key) return null;
  const path = request.nextUrl.pathname;
  if (PASS_THROUGH.test(path) || path.startsWith("/s/")) return null;
  const url = request.nextUrl.clone();
  url.pathname = `/s/${encodeURIComponent(key)}${path === "/" ? "" : path}`;
  const h = new Headers(request.headers);
  h.set("x-site-base", "");
  return NextResponse.rewrite(url, { request: { headers: h } });
}
