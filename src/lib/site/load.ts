import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, isLocale } from "@/i18n/config";
import { getBookingRepo, type BookingSite, type Listing } from "@/lib/booking";
import { getPublicRepo, isDemoMode } from "@/lib/data";
import { readWebsiteSettings, type SiteConfig } from "./config";
import { siteText } from "./i18n";

export const PREVIEW_COOKIE = "fj_site_preview";
export const BASE_HEADER = "x-site-base";

export interface LoadedSite {
  config: SiteConfig;
  site: BookingSite;
  /** Enhetene som vises på nettsiden, i valgt rekkefølge. */
  listings: Listing[];
  /** Prefiks for lenker: "" på underdomene/eget domene, ellers /s/<slug>. */
  base: string;
  draft: boolean;
  locale: keyof typeof siteText;
  t: (typeof siteText)["nb"];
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

/**
 * Henter nettsiden for /s/[site]. `site` er organisasjonens slug, eller et eget domene
 * (inneholder punktum) når middleware har skrevet om forespørselen.
 */
export const loadSite = cache(async (param: string): Promise<LoadedSite | null> => {
  const key = decodeURIComponent(param).toLowerCase();
  const pub = getPublicRepo();
  const org = key.includes(".") ? await pub.getOrgByDomain(key) : await pub.getOrg(key);
  if (!org) return null;
  const site = await getBookingRepo().getSite(org.slug);
  if (!site) return null;

  const settings = readWebsiteSettings(org.settings, org, site.listings[0]?.images[0] ?? "");
  const jar = await cookies();
  const wantsDraft = jar.get(PREVIEW_COOKIE)?.value === org.slug;
  const draft = wantsDraft && (await canPreview(org.slug));
  const config = draft || !settings.published ? settings.draft : settings.published;

  const order = config.units;
  const listings = order ? order.map((id) => site.listings.find((l) => l.id === id)).filter((l): l is Listing => !!l) : site.listings;

  const h = await headers();
  const base = h.get(BASE_HEADER) ?? `/s/${org.slug}`;
  const c = jar.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(c) ? c : config.language;

  return { config, site, listings, base, draft, locale, t: siteText[locale] };
});
