/**
 * Prisen på Start slik den vises på nettsiden, per språk. Norge, Sverige og Danmark i egne kroner,
 * Finland og engelsk i euro. Alle priser er uten merverdiavgift.
 * Endres en pris her, må tekstene i src/i18n/messages/<språk>.ts (FAQ, pristabell), vilkårene
 * (src/lib/legal/docs/<språk>/vilkar.tsx) og hjelpeartikkelen om abonnement endres samtidig.
 * NB: Selve abonnementet belastes foreløpig i NOK (src/lib/billing/plans.ts). Før første kunde
 * utenfor Norge må prisene opprettes i Stripe i riktig valuta.
 */
import type { Locale } from "@/i18n/config";

export type Currency = "NOK" | "SEK" | "DKK" | "EUR";

export const startPrice: Record<Locale, { amount: number; currency: Currency; /** Tallet som vises stort i priskortet. */ display: string; /** I løpende tekst. */ text: string }> = {
  nb: { amount: 299, currency: "NOK", display: "299", text: "299 kr" },
  sv: { amount: 299, currency: "SEK", display: "299", text: "299 kr" },
  da: { amount: 199, currency: "DKK", display: "199", text: "199 kr." },
  fi: { amount: 26, currency: "EUR", display: "26", text: "26 €" },
  en: { amount: 26, currency: "EUR", display: "€26", text: "€26" },
};
