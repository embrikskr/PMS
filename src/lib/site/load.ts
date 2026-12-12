import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { getBookingRepo, type BookingSite, type Listing } from "@/lib/booking";
import { getPublicRepo, isDemoMode } from "@/lib/data";
import { getGuestLang, type GuestLang } from "@/lib/guest-lang";
import { isSupabaseConfigured, siteUrl } from "@/lib/supabase/env";
import { readWebsiteSettings, subdomainUrl, type SiteConfig } from "./config";
import { findVerifiedOrg, getDomainStore } from "./domain-store";
import { isReservedSlug } from "./reserved";
import { siteText, type SiteText } from "./i18n";

export const PREVIEW_COOKIE = "fj_site_preview";
export const BASE_HEADER = "x-site-base";

export interface LoadedSite {
  config: SiteConfig;
  site: BookingSite;
  /** Enhetene som vises på nettsiden, i valgt rekkefølge. */
  listings: Listing[];
  /** Prefiks for lenker: "" på underdomene/eget domene, ellers /s/<slug>. */
  base: string;
  /** Den offentlige adressen til forsiden uten skråstrek til slutt (til canonical, sitemap og hreflang). */
  origin: string;
  /** Finnes det en publisert versjon? Uten den ser bare eieren siden (forhåndsvisning). */
  published: boolean;
  /** Vises utkastet (forhåndsvisning for innlogget eier)? Da skal siden aldri indekseres. */
  preview: boolean;
  lang: GuestLang;
  /** Kom språket fra ?lang= i adressen? Da tas det med i interne lenker. */
  langInUrl: boolean;
  t: SiteText;
  /** Intern lenke: href("/enheter", { inn: "2027-01-01" }). Tar med språket når det er valgt i adressen. */
  href: (path?: string, params?: Record<string, string | undefined>) => string;
}

/** Kan den som ser på se utkastet? Demo: ja. Ellers bare innloggede i samme organisasjon. */
async function canPreview(slug: string) {
  if (isDemoMode) return true;
  try {
    const { getCurrentOrg } = await import("@/lib/auth");
    return (await getCurrentOrg())?.organization.slug === slug;
  } catch {
    return false;
  }
}

/** Slug for organisasjonen som har verifisert dette egne domenet. Uverifiserte domener gir null. */
async function slugForDomain(host: string): Promise<{ slug: string; domain: string; pointsHere: boolean } | null> {
  const claim = await findVerifiedOrg(await getDomainStore(), host);
  if (!claim) return null;
  if (!isSupabaseConfigured) return claim.organizationId === "demo" ? { slug: "nordichosts", domain: claim.domain, pointsHere: claim.pointsHere } : null;
  const { createAdminClient } = await import("@/lib/supabase/server");
  const { data } = await createAdminClient().from("organizations").select("slug").eq("id", claim.organizationId).maybeSingle();
  return data ? { slug: data.slug, domain: claim.domain, pointsHere: claim.pointsHere } : null;
}

interface BaseSite {
  config: SiteConfig;
  site: BookingSite;
  listings: Listing[];
  base: string;
  origin: string;
  published: boolean;
  preview: boolean;
}

/** Alt som ikke avhenger av språk. Cachet per forespørsel. */
const loadBase = cache(async (param: string): Promise<BaseSite | null> => {
  let key: string;
  try {
    key = decodeURIComponent(param).toLowerCase();
  } catch {
    return null;
  }
  const pub = getPublicRepo();
  const viaDomain = key.includes(".") ? await slugForDomain(key) : null;
  if (key.includes(".") && !viaDomain) return null;
  if (!viaDomain && isReservedSlug(key)) return null;
  const org = await pub.getOrg(viaDomain?.slug ?? key);
  if (!org) return null;
  const site = await getBookingRepo().getSite(org.slug);
  if (!site) return null;

  const settings = readWebsiteSettings(org.settings, org, site.listings[0]?.images[0] ?? "", { demoPublished: isDemoMode });
  const jar = await cookies();
  const preview = jar.get(PREVIEW_COOKIE)?.value === org.slug && (await canPreview(org.slug));
  // Ikke publisert: finnes ikke for andre enn eieren i forhåndsvisning.
  if (!settings.published && !preview) return null;
  const config = preview ? settings.draft : settings.published!;

  const order = config.units;
  const listings = order ? order.map((id) => site.listings.find((l) => l.id === id)).filter((l): l is Listing => !!l) : site.listings;

  const h = await headers();
  const rewritten = h.get(BASE_HEADER) !== null;
  const base = rewritten ? "" : `/s/${org.slug}`;

  // Hovedadressen: verifisert eget domene som peker hit, ellers der gjesten faktisk er.
  let custom = viaDomain;
  if (!custom) {
    const mine = await (await getDomainStore()).getForOrg(org.id).catch(() => null);
    if (mine?.status === "verified") custom = { slug: org.slug, domain: mine.domain, pointsHere: mine.pointsHere };
  }
  let origin: string;
  if (custom?.pointsHere) origin = `https://${custom.domain}`;
  else if (rewritten) {
    const host = (h.get("host") ?? "").toLowerCase();
    const proto = h.get("x-forwarded-proto")?.split(",")[0] || (/^(localhost|[^.]+\.localhost)(:\d+)?$/.test(host) ? "http" : "https");
    origin = `${proto}://${host}`;
  } else if (process.env.NEXT_PUBLIC_SITES_DOMAIN) origin = subdomainUrl(org.slug);
  else origin = `${siteUrl()}/s/${org.slug}`;

  return { config, site, listings, base, origin, published: !!settings.published, preview };
});

/**
 * Henter nettsiden for /s/[site]. `site` er organisasjonens slug, eller et eget domene
 * (inneholder punktum) når middleware har skrevet om forespørselen. `searchLang` er ?lang=.
 * null = finnes ikke, er ikke publisert, eller domenet er ikke verifisert (gi 404).
 */
export async function loadSite(param: string, searchLang?: string | string[] | null): Promise<LoadedSite | null> {
  const b = await loadBase(param);
  if (!b) return null;
  const q = Array.isArray(searchLang) ? searchLang[0] : searchLang;
  const lang = await getGuestLang(q, b.config.language);
  const langInUrl = !!q && lang === q.toLowerCase().split("-")[0].replace(/^(no|nn)$/, "nb");
  const href = (path = "", params: Record<string, string | undefined> = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
    if (langInUrl) qs.set("lang", lang);
    const s = qs.toString();
    return `${b.base}${path}` + (s ? `?${s}` : "") || "/";
  };
  return { ...b, lang, langInUrl, t: siteText[lang], href };
}

/**
 * Er nettsiden til denne organisasjonen publisert? Bookingflyten (/book, /api/book) skal kalle denne
 * og gi 404 når svaret er nei, slik at upubliserte kontoer ikke kan bookes av hvem som helst.
 */
export async function isSitePublished(slug: string): Promise<boolean> {
  if (!slug || isReservedSlug(slug)) return false;
  const org = await getPublicRepo().getOrg(slug.toLowerCase());
  if (!org) return false;
  return !!readWebsiteSettings(org.settings, org, "", { demoPublished: isDemoMode }).published;
}
