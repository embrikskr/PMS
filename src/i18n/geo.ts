/**
 * Hvilket språk en ny besøkende får på nettsiden, ut fra landet de er i.
 * Norge, Sverige, Danmark og Finland får sitt eget språk. Andre land får språket nettleseren ber om
 * hvis vi har det, ellers engelsk. Har besøkende valgt språk selv (cookie), gjelder valget.
 * Landet kommer fra Vercel (x-vercel-ip-country). Lokalt finnes det ikke: sett GEO_TEST_COUNTRY=DK
 * i .env.local for å prøve. Uten land skjer ingenting, og siden vises på norsk som før.
 */
import { isLocale, type Locale } from "./config";

const COUNTRY_LOCALE: Record<string, Locale> = { NO: "nb", SJ: "nb", SE: "sv", AX: "sv", DK: "da", FO: "da", GL: "da", FI: "fi" };

/** Søkemotorer og lenkeforhåndsvisninger skal se adressen de ba om, ikke sendes videre. */
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|quora|pinterest|whatsapp|telegram|lighthouse|headless/i;

export function isBot(userAgent: string | null | undefined): boolean {
  return !userAgent || BOT.test(userAgent);
}

function fromAcceptLanguage(header: string | null | undefined): Locale | null {
  for (const part of (header ?? "").split(",")) {
    const base = part.split(";")[0].trim().toLowerCase().split("-")[0];
    if (base === "nb" || base === "nn" || base === "no") return "nb";
    if (isLocale(base)) return base;
  }
  return null;
}

/** Språket for et land (ISO-kode med to bokstaver). null når landet er ukjent. */
export function localeForCountry(country: string | null | undefined, acceptLanguage?: string | null): Locale | null {
  const c = (country ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return null;
  return COUNTRY_LOCALE[c] ?? fromAcceptLanguage(acceptLanguage) ?? "en";
}
