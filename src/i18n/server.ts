import "server-only";
import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, defaultLocale, isLocale, localeFromAcceptLanguage, type Locale } from "./config";
import { messages } from "./messages";

/** Språket for denne forespørselen: valgt språk i informasjonskapsel, ellers nettleserens språk, ellers norsk. */
export async function getLocale(): Promise<Locale> {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(c)) return c;
  try {
    return localeFromAcceptLanguage((await headers()).get("accept-language"));
  } catch {
    return defaultLocale;
  }
}

export async function getI18n() {
  const locale = await getLocale();
  return { locale, t: messages[locale] };
}
