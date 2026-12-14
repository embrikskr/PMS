/**
 * Metadata for markedssidene: egen adresse per språk (canonical), hreflang til de andre språkene
 * og Open Graph. Sider som bare finnes på norsk får canonical, men ingen hreflang.
 */
import type { Metadata } from "next";
import { locales, type Locale } from "@/i18n/config";
import { languageAlternates, localizedPath } from "@/i18n/routing";
import { company } from "@/lib/company";
import { getMarketingText } from "./i18n";

/** Hoveddomenet. Samme som metadataBase i rot-layouten, sitemap og robots. */
export const SITE_URL = "https://northguest.com";

/** Full adresse til en markedsside på et språk. */
export function absoluteUrl(path: string, locale: Locale = "nb"): string {
  const p = localizedPath(path, locale);
  return p === "/" ? SITE_URL : SITE_URL + p;
}

export function pageMetadata({
  path,
  locale,
  title,
  description,
  absoluteTitle,
}: {
  /** Stien uten språkprefiks, f.eks. "/priser". */
  path: string;
  locale: Locale;
  title: string;
  description?: string;
  /** Tittelen brukes som den er, uten « · Northguest» bak (forsiden). */
  absoluteTitle?: boolean;
}): Metadata {
  const url = absoluteUrl(path, locale);
  const languages = languageAlternates(path, SITE_URL);
  const translated = Object.keys(languages).length > 0;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: url, ...(translated ? { languages } : {}) },
    openGraph: {
      type: "website",
      siteName: company.product,
      url,
      title: absoluteTitle ? title : `${title} · ${company.product}`,
      description,
      locale: getMarketingText(locale).meta.ogLocale,
      ...(translated ? { alternateLocale: locales.filter((l) => l !== locale).map((l) => getMarketingText(l).meta.ogLocale) } : {}),
    },
  };
}
