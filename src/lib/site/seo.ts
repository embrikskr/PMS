/**
 * Søkemotorsynlighet for vertsnettsider: canonical, hreflang, sitemap, robots og strukturerte data.
 * Ren logikk (ingen database), så den kan testes direkte.
 */
import type { Metadata } from "next";
import { GUEST_LANGS, GUEST_LANG_LOCALE, type GuestLang } from "@/lib/guest-lang";
import type { Listing } from "@/lib/booking/types";
import { imageUrl, type SiteConfig } from "./config";

/** Det SEO-funksjonene trenger fra en lastet side. */
export interface SeoSite {
  config: SiteConfig;
  origin: string;
  lang: GuestLang;
  published: boolean;
  preview: boolean;
  listings: Pick<Listing, "id">[];
}

/** Full adresse til en underside på et gitt språk. Standardspråket har ingen ?lang=. */
export function pageUrl(s: Pick<SeoSite, "origin" | "config">, path = "", lang?: GuestLang): string {
  const url = `${s.origin}${path}` || "/";
  return lang && lang !== s.config.language ? `${url}?lang=${lang}` : url;
}

/** hreflang-kart for en underside (alle gjestespråk + x-default). */
export function languageAlternates(s: Pick<SeoSite, "origin" | "config">, path = ""): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of GUEST_LANGS) out[l] = pageUrl(s, path, l);
  out["x-default"] = pageUrl(s, path);
  return out;
}

/** Metadata for én side: tittel, beskrivelse, canonical, hreflang og Open Graph. Upublisert = noindex. */
export function siteMetadata(s: SeoSite, page: { path?: string; title: string; description?: string; image?: string }): Metadata {
  const path = page.path ?? "";
  const description = (page.description ?? "").replace(/\s+/g, " ").trim().slice(0, 170) || undefined;
  const url = pageUrl(s, path, s.lang);
  const indexable = s.published && !s.preview;
  return {
    title: { absolute: page.title },
    description,
    alternates: { canonical: url, languages: languageAlternates(s, path) },
    robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      type: "website",
      url,
      siteName: s.config.name,
      title: page.title,
      description,
      locale: GUEST_LANG_LOCALE[s.lang].replace("-", "_"),
      images: page.image ? [{ url: imageUrl(page.image, 1200) }] : undefined,
    },
    twitter: { card: page.image ? "summary_large_image" : "summary", title: page.title, description },
  };
}

/** Sidene som skal i sitemap, som stier under forsiden. */
export function sitemapPaths(s: Pick<SeoSite, "config" | "listings">): string[] {
  return [
    "",
    "/enheter",
    ...s.listings.map((l) => `/enheter/${encodeURIComponent(l.id)}`),
    ...(s.config.showAbout ? ["/om-oss"] : []),
    ...(s.config.showContact ? ["/kontakt"] : []),
  ];
}

const xml = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function buildSitemapXml(s: Pick<SeoSite, "config" | "listings" | "origin">, lastModified?: string | null): string {
  const urls = sitemapPaths(s).map((path) => {
    const alternates = Object.entries(languageAlternates(s, path))
      .map(([lang, href]) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${xml(href)}"/>`)
      .join("\n");
    const mod = lastModified ? `\n    <lastmod>${xml(lastModified.slice(0, 10))}</lastmod>` : "";
    return `  <url>\n    <loc>${xml(pageUrl(s, path))}</loc>${mod}\n${alternates}\n  </url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`;
}

/** robots.txt for vertens nettside. Upublisert/forhåndsvisning: steng alt. */
export function buildRobotsTxt(s: Pick<SeoSite, "origin" | "published" | "preview">): string {
  if (!s.published || s.preview) return "User-agent: *\nDisallow: /\n";
  return `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /betal/\n\nSitemap: ${s.origin}/sitemap.xml\n`;
}

const absolute = (ref: string, w: number) => {
  const u = imageUrl(ref, w);
  return /^https?:/.test(u) ? u : "";
};

/** schema.org for firmaet (forsiden). */
export function businessJsonLd(s: Pick<SeoSite, "config" | "origin">): Record<string, unknown> {
  const c = s.config;
  return {
    "@context": "https://schema.org",
    "@type": "LodgingBusiness",
    name: c.name,
    url: pageUrl(s),
    ...(c.seoDescription || c.heroSubtitle ? { description: c.seoDescription || c.heroSubtitle } : {}),
    ...(absolute(c.heroImage, 1200) ? { image: [absolute(c.heroImage, 1200)] } : {}),
    ...(absolute(c.logo, 400) ? { logo: absolute(c.logo, 400) } : {}),
    ...(c.email ? { email: c.email } : {}),
    ...(c.phone ? { telephone: c.phone } : {}),
    ...(c.address ? { address: c.address.replace(/\s*\n\s*/g, ", ") } : {}),
  };
}

/**
 * schema.org VacationRental for en enhet. aggregateRating tas bare med når enheten har
 * ekte anmeldelser (antall over null og en karakter), aldri ellers.
 */
export function listingJsonLd(s: Pick<SeoSite, "config" | "origin">, l: Listing): Record<string, unknown> {
  const images = l.images.map((i) => absolute(i, 1200)).filter(Boolean).slice(0, 12);
  const hasReviews = typeof l.rating === "number" && l.rating > 0 && l.reviewCount > 0;
  return {
    "@context": "https://schema.org",
    "@type": "VacationRental",
    "@id": pageUrl(s, `/enheter/${encodeURIComponent(l.id)}`),
    identifier: l.id,
    name: l.name,
    url: pageUrl(s, `/enheter/${encodeURIComponent(l.id)}`),
    ...(l.description ? { description: l.description.slice(0, 2000) } : {}),
    ...(images.length ? { image: images } : {}),
    address: { "@type": "PostalAddress", addressLocality: l.city, ...(l.region ? { addressRegion: l.region } : {}), addressCountry: l.country },
    containsPlace: {
      "@type": "Accommodation",
      additionalType: "EntirePlace",
      occupancy: { "@type": "QuantitativeValue", value: l.maxGuests },
      numberOfBedrooms: l.bedrooms,
      numberOfBathroomsTotal: l.bathrooms,
      ...(l.beds ? { bed: { "@type": "BedDetails", numberOfBeds: l.beds } } : {}),
      ...(l.amenities.length ? { amenityFeature: l.amenities.slice(0, 30).map((name) => ({ "@type": "LocationFeatureSpecification", name, value: true })) } : {}),
    },
    ...(l.checkInTime ? { checkinTime: l.checkInTime } : {}),
    ...(l.checkOutTime ? { checkoutTime: l.checkOutTime } : {}),
    ...(l.fromPrice > 0
      ? { offers: { "@type": "Offer", price: (l.fromPrice / 100).toFixed(2), priceCurrency: l.currency, description: "Fra-pris per natt", url: pageUrl(s, `/enheter/${encodeURIComponent(l.id)}`) } }
      : {}),
    ...(hasReviews ? { aggregateRating: { "@type": "AggregateRating", ratingValue: Number(l.rating!.toFixed(2)), reviewCount: l.reviewCount, bestRating: 5 } } : {}),
    provider: { "@type": "LodgingBusiness", name: s.config.name, url: pageUrl(s) },
  };
}

/** Trygg JSON til <script type="application/ld+json"> (ingen «</script» i innholdet). */
export function jsonLdString(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
