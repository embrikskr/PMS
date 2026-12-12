/**
 * Språkoppsett for hele appen (nettsiden og /app).
 *
 * Nettsiden: språket står i adressen (norsk uten prefiks, ellers /sv, /da, /fi, /en), se ./routing.ts
 * og src/middleware.ts. Dashbordet: språket lagres i en informasjonskapsel (LOCALE_COOKIE).
 * Serverkomponenter: `const { locale, t } = await getI18n()` fra "@/i18n/server".
 * Klientkomponenter: `const { locale, t } = useI18n()` fra "@/i18n/client"
 * (krever <I18nProvider> lenger opp, se src/app/(marketing)/layout.tsx).
 * Lenker på nettsiden: <LocalLink> fra "@/components/marketing/LocalLink" beholder språkprefikset.
 * Tekstene ligger i src/i18n/messages/<språk>.ts. nb.ts er fasiten for formen;
 * de andre filene må ha nøyaktig samme nøkler (TypeScript sjekker det).
 * Ny seksjon for dashboardet: legg til f.eks. `app: { ... }` i alle fem filene.
 */
export const locales = ["nb", "sv", "da", "fi", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "nb";
export const LOCALE_COOKIE = "fjordly_lang";

export const localeNames: Record<Locale, string> = {
  nb: "Norsk",
  sv: "Svenska",
  da: "Dansk",
  fi: "Suomi",
  en: "English",
};

/** BCP 47-kode til <html lang> og Intl-formatering. */
export const htmlLang: Record<Locale, string> = { nb: "nb-NO", sv: "sv-SE", da: "da-DK", fi: "fi-FI", en: "en" };

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (locales as readonly string[]).includes(v);
}

/** Gjett språk fra nettleserens Accept-Language når brukeren ikke har valgt selv. */
export function localeFromAcceptLanguage(header: string | null | undefined): Locale {
  if (!header) return defaultLocale;
  for (const part of header.split(",")) {
    const tag = part.split(";")[0].trim().toLowerCase();
    const base = tag.split("-")[0];
    if (base === "nb" || base === "nn" || base === "no") return "nb";
    if (isLocale(base)) return base;
  }
  return defaultLocale;
}
