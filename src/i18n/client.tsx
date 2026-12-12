"use client";

import { createContext, useContext } from "react";
import { defaultLocale, LOCALE_COOKIE, type Locale } from "./config";
import { messages, type Messages } from "./messages";

const Ctx = createContext<Locale>(defaultLocale);

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <Ctx.Provider value={locale}>{children}</Ctx.Provider>;
}

export function useI18n(): { locale: Locale; t: Messages } {
  const locale = useContext(Ctx);
  return { locale, t: messages[locale] };
}

/** Lagrer språkvalget i ett år (brukes av dashbordet; nettsiden har språket i adressen). */
export function saveLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}
