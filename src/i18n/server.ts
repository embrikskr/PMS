import "server-only";
import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, defaultLocale, isLocale, localeFromAcceptLanguage, type Locale } from "./config";
import { LOCALE_HEADER } from "./routing";
import { messages } from "./messages";

/**
 * Språket for denne forespørselen.
 * Markedssidene: adressen bestemmer (middleware setter LOCALE_HEADER: norsk uten prefiks, ellers /sv, /da, /fi, /en).
 * Resten (dashbordet m.m.): valgt språk i informasjonskapsel, ellers nettleserens språk, ellers norsk.
 */
export async function getLocale(): Promise<Locale> {
  try {
    const fromUrl = (await headers()).get(LOCALE_HEADER);
    if (isLocale(fromUrl)) return fromUrl;
  } catch {
    // Utenfor en forespørsel: fall tilbake til cookie/standard.
  }
  const c = await getCookieLocale();
  if (c) return c;
  try {
    return localeFromAcceptLanguage((await headers()).get("accept-language"));
  } catch {
    return defaultLocale;
  }
}

/** Språket brukeren selv har valgt i språkvelgeren (cookie), eller null. */
export async function getCookieLocale(): Promise<Locale | null> {
  try {
    const c = (await cookies()).get(LOCALE_COOKIE)?.value;
    return isLocale(c) ? c : null;
  } catch {
    return null;
  }
}

export async function getI18n() {
  const locale = await getLocale();
  return { locale, t: messages[locale] };
}
