/**
 * Språk i adressen for de offentlige markedssidene.
 * Norsk har ingen prefiks (/priser). Svensk, dansk, finsk og engelsk har /sv, /da, /fi, /en foran.
 * Sidene ligger bare ett sted i src/app/(marketing): middleware skriver /sv/priser om til /priser
 * og sender språket videre i forespørselshodet LOCALE_HEADER, som getLocale() leser før cookien.
 * Rene funksjoner uten Next-avhengigheter, så de kan testes og brukes på edge.
 */
import { defaultLocale, isLocale, locales, type Locale } from "./config";

/** Settes av middleware. Fjernes alltid fra innkommende forespørsler først. */
export const LOCALE_HEADER = "x-fjordly-lang";

/** Språkene som har eget prefiks i adressen. */
export const prefixedLocales = locales.filter((l) => l !== defaultLocale) as Exclude<Locale, "nb">[];

/** Markedssider som er oversatt til alle språk (faste adresser). */
export const translatedPaths = [
  "/",
  "/funksjoner",
  "/ai",
  "/priser",
  "/integrasjoner",
  "/bytt",
  "/om-oss",
  "/kontakt",
  "/demo",
  "/bli-kunde",
  "/hjelp",
  "/partnere",
  "/karriere",
  "/sikkerhet",
] as const;

/** Oversatte sider med slug: /funksjoner/<slug> og /losninger/<slug>. */
export const translatedSections = ["/funksjoner", "/losninger"] as const;

/** Markedssider som bare finnes på norsk (juridisk, blogg og hjelpeartikler). */
export const norwegianOnlyPaths = ["/personvern", "/vilkar", "/databehandleravtale", "/underleverandorer", "/informasjonskapsler", "/blogg"] as const;
/** Norske sider med slug: /blogg/<slug> og /hjelp/<slug>. */
export const norwegianOnlySections = ["/blogg", "/hjelp"] as const;

const SLUG = /^[a-z0-9][a-z0-9-]*$/;

function sectionMatch(path: string, sections: readonly string[]): boolean {
  return sections.some((s) => path.startsWith(`${s}/`) && SLUG.test(path.slice(s.length + 1)));
}

function normalize(path: string): string {
  const p = path.length > 1 ? path.replace(/\/+$/, "") : path;
  return p || "/";
}

/** Finnes siden på alle språk? */
export function isTranslatedPath(path: string): boolean {
  const p = normalize(path);
  return (translatedPaths as readonly string[]).includes(p) || sectionMatch(p, translatedSections);
}

/** Markedsside som bare finnes på norsk? */
export function isNorwegianOnlyPath(path: string): boolean {
  const p = normalize(path);
  return (norwegianOnlyPaths as readonly string[]).includes(p) || sectionMatch(p, norwegianOnlySections);
}

export function isMarketingPath(path: string): boolean {
  return isTranslatedPath(path) || isNorwegianOnlyPath(path);
}

/** Deler /sv/priser i språk og sti. Uten gyldig språkprefiks er locale null. */
export function splitLocalePrefix(pathname: string): { locale: Locale | null; path: string } {
  const m = /^\/([a-z]{2})(\/.*)?$/.exec(pathname);
  if (!m || !isLocale(m[1])) return { locale: null, path: normalize(pathname) };
  return { locale: m[1], path: normalize(m[2] ?? "/") };
}

/** Stien uten språkprefiks (for usePathname() i klientkomponenter). */
export function stripLocalePrefix(pathname: string): string {
  return splitLocalePrefix(pathname).path;
}

/** Stien med riktig prefiks for språket. Sider som bare finnes på norsk får aldri prefiks. */
export function localizedPath(path: string, locale: Locale): string {
  const p = normalize(path);
  if (locale === defaultLocale || !isTranslatedPath(p)) return p;
  return p === "/" ? `/${locale}` : `/${locale}${p}`;
}

/**
 * Intern lenke med språkprefiks. Beholder ?spørring og #anker.
 * Eksterne lenker, mailto:, rene ankre og sider utenfor nettsiden (/registrer, /logg-inn, /app) returneres urørt.
 */
export function localizedHref(href: string, locale: Locale): string {
  if (locale === defaultLocale || !href.startsWith("/") || href.startsWith("//")) return href;
  const cut = href.search(/[?#]/);
  const path = cut === -1 ? href : href.slice(0, cut);
  const rest = cut === -1 ? "" : href.slice(cut);
  if (!isTranslatedPath(path)) return href;
  return localizedPath(path, locale) + rest;
}

export type LocaleRoute =
  /** Ikke en markedsside: ingen språkheader, språket kommer fra cookie som før. */
  | { kind: "pass"; locale: Locale | null }
  /** Markedsside uten prefiks: alltid norsk. */
  | { kind: "marketing"; locale: Locale }
  /** /sv/priser: vis /priser på svensk. */
  | { kind: "rewrite"; locale: Locale; path: string }
  /** /nb/priser eller /sv/personvern: send til adressen uten prefiks. */
  | { kind: "redirect"; path: string };

/** Hva middleware skal gjøre med en sti på hoveddomenet. */
export function resolveLocaleRoute(pathname: string): LocaleRoute {
  const { locale, path } = splitLocalePrefix(pathname);
  if (!locale) return isMarketingPath(path) ? { kind: "marketing", locale: defaultLocale } : { kind: "pass", locale: null };
  if (!isMarketingPath(path)) return { kind: "pass", locale: locale === defaultLocale ? null : locale };
  if (locale === defaultLocale || !isTranslatedPath(path)) return { kind: "redirect", path };
  return { kind: "rewrite", locale, path };
}

/** hreflang-koder. x-default peker på den norske adressen. */
export const hreflang: Record<Locale, string> = { nb: "nb", sv: "sv", da: "da", fi: "fi", en: "en" };

/** Alle språkversjoner av en side, til <link rel="alternate"> og sitemap. Tom for sider som bare finnes på norsk. */
export function languageAlternates(path: string, base = ""): Record<string, string> {
  if (!isTranslatedPath(path)) return {};
  const url = (l: Locale) => base + (localizedPath(path, l) === "/" && base ? "" : localizedPath(path, l));
  const out: Record<string, string> = {};
  for (const l of locales) out[hreflang[l]] = url(l);
  out["x-default"] = url(defaultLocale);
  return out;
}
