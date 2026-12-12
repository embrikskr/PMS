"use client";
import { I18nProvider, useI18n } from "@/i18n/client";
import type { Locale } from "@/i18n/config";
import { currencyFor, setCurrency, setDateLocale } from "@/lib/app/format";

/**
 * Språk og valuta for dashboardet: samme informasjonskapsel og tekstfiler som nettsiden.
 * Valutaen kommer fra organisasjonen (currency), ellers fra landet, ellers NOK.
 * Settes under rendring både på server og klient, så HTML-en blir lik (ingen hydreringsfeil).
 */
export function AppI18n({ locale, currency, country, children }: { locale: Locale; currency?: string | null; country?: string | null; children: React.ReactNode }) {
  setDateLocale(locale);
  // Uten valuta fra layouten: nullstill på serveren (modultilstanden deles mellom forespørsler),
  // men la klienten beholde det en side eventuelt har satt med useCurrency().
  if (currency || country) setCurrency(currencyFor(currency, country));
  else if (typeof window === "undefined") setCurrency("NOK");
  return <I18nProvider locale={locale}>{children}</I18nProvider>;
}

/** Setter valuta for et undertre (sider som kjenner organisasjonens valuta selv). */
export function useCurrency(currency?: string | null, country?: string | null) {
  if (currency || country) setCurrency(currencyFor(currency, country));
}

/** Dashboardtekstene (t.app) for valgt språk. */
export function useAppT() {
  const { locale, t } = useI18n();
  return { locale, a: t.app };
}
