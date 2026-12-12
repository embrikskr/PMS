"use client";
import { I18nProvider, useI18n } from "@/i18n/client";
import type { Locale } from "@/i18n/config";
import { setDateLocale } from "@/lib/app/format";

/** Språk for dashboardet: samme informasjonskapsel og tekstfiler som nettsiden. */
export function AppI18n({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  setDateLocale(locale);
  return <I18nProvider locale={locale}>{children}</I18nProvider>;
}

/** Dashboardtekstene (t.app) for valgt språk. */
export function useAppT() {
  const { locale, t } = useI18n();
  return { locale, a: t.app };
}
