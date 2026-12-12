/**
 * Språk for sider gjesten ser (bookingside, betaling, vertens nettside, gjesteguide).
 * Rekkefølge: ?lang= i adressen, cookie `guest_lang`, nettleserens Accept-Language, så norsk.
 * Selve tekstene ligger hos hver del (f.eks. src/lib/booking/i18n.ts, src/lib/site/i18n.ts).
 */
export const GUEST_LANGS = ["nb", "en", "de", "sv", "da", "fi"] as const;
export type GuestLang = (typeof GUEST_LANGS)[number];
export const GUEST_LANG_COOKIE = "guest_lang";
export const GUEST_LANG_NAMES: Record<GuestLang, string> = { nb: "Norsk", en: "English", de: "Deutsch", sv: "Svenska", da: "Dansk", fi: "Suomi" };
/** BCP 47 for Intl-formattering av datoer og beløp. */
export const GUEST_LANG_LOCALE: Record<GuestLang, string> = { nb: "nb-NO", en: "en-GB", de: "de-DE", sv: "sv-SE", da: "da-DK", fi: "fi-FI" };

export function isGuestLang(v: unknown): v is GuestLang {
  return typeof v === "string" && (GUEST_LANGS as readonly string[]).includes(v);
}

function normalize(tag: string): GuestLang | null {
  const t = tag.toLowerCase().split("-")[0];
  if (t === "no" || t === "nn") return "nb";
  return isGuestLang(t) ? t : null;
}

export function pickGuestLang(input: { query?: string | null; cookie?: string | null; acceptLanguage?: string | null; fallback?: GuestLang }): GuestLang {
  const q = input.query ? normalize(input.query) : null;
  if (q) return q;
  const c = input.cookie ? normalize(input.cookie) : null;
  if (c) return c;
  for (const part of (input.acceptLanguage ?? "").split(",")) {
    const l = normalize(part.split(";")[0].trim());
    if (l) return l;
  }
  return input.fallback ?? "nb";
}

/** For serverkomponenter og route handlers. `searchLang` er verdien av ?lang=. */
export async function getGuestLang(searchLang?: string | null, fallback?: GuestLang): Promise<GuestLang> {
  const { cookies, headers } = await import("next/headers");
  const [c, h] = await Promise.all([cookies(), headers()]);
  return pickGuestLang({ query: searchLang, cookie: c.get(GUEST_LANG_COOKIE)?.value, acceptLanguage: h.get("accept-language"), fallback });
}
