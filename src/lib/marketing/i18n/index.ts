/**
 * Markedssidenes tekster per språk. Bare til bruk på serveren (sidene sender ferdige tekster ned til klientkomponenter),
 * så ikke alle fem språk havner i nettleseren.
 */
import { defaultLocale, type Locale } from "@/i18n/config";
import { messages } from "@/i18n/messages";
import { company } from "@/lib/company";
import { features, type Feature } from "../features";
import { integrations, solutions, type Integration, type Solution } from "../content";
import { helpTopics } from "../help";
import { nb, type MarketingText } from "./nb";
import { sv } from "./sv";
import { da } from "./da";
import { fi } from "./fi";
import { en } from "./en";

export type { MarketingText };

/** Bytter {navn} i en tekst. */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m));
}

function fillDeep<T>(value: T, values: Record<string, string>): T {
  if (typeof value === "string") return fill(value, values) as T;
  if (Array.isArray(value)) return value.map((v) => fillDeep(v, values)) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fillDeep(v, values)])) as T;
  return value;
}

/** Rå tekster (med {product}). Brukes av testen som sjekker at språkene har samme form. */
export const rawMarketingText: Record<Locale, MarketingText> = { nb, sv, da, fi, en };

const cache = new Map<Locale, MarketingText>();

export function getMarketingText(locale: Locale): MarketingText {
  let t = cache.get(locale);
  if (!t) {
    t = fillDeep(rawMarketingText[locale], { product: company.product });
    cache.set(locale, t);
  }
  return t;
}

/** Funksjonene med navn og tekst på valgt språk. Slug, ikon, bilde og gruppe er felles. */
export function getFeatures(locale: Locale): Feature[] {
  if (locale === defaultLocale) return features;
  const m = messages[locale].features;
  const d = getMarketingText(locale).features;
  return features.map((f) => ({ ...f, ...m[f.slug], ...d[f.slug] }));
}

export function getFeature(slug: string, locale: Locale): Feature | undefined {
  return getFeatures(locale).find((f) => f.slug === slug);
}

export function getSolutions(locale: Locale): Solution[] {
  if (locale === defaultLocale) return solutions;
  const m = messages[locale].solutions;
  const d = getMarketingText(locale).solutions;
  return solutions.map((s) => ({ ...s, ...m[s.slug], ...d[s.slug] }));
}

export function getSolution(slug: string, locale: Locale): Solution | undefined {
  return getSolutions(locale).find((s) => s.slug === slug);
}

export type LocalizedIntegration = Pick<Integration, "icon" | "color"> & {
  /** Norsk navn: stabil nøkkel. */
  key: string;
  name: string;
  category: Integration["category"];
  categoryLabel: string;
  text: string;
  available: boolean;
  statusLabel: string;
};

export function getIntegrations(locale: Locale): LocalizedIntegration[] {
  const t = getMarketingText(locale).integrations;
  return integrations.map((i) => ({
    key: i.name,
    name: t.names[i.name] ?? i.name,
    icon: i.icon,
    color: i.color,
    category: i.category,
    categoryLabel: t.categories[i.category],
    text: t.text[i.name] ?? i.text,
    available: i.status === "Tilgjengelig",
    statusLabel: i.status ? t.status[i.status] : "",
  }));
}

export function getHelpTopics(locale: Locale): { slug: string; title: string; text: string }[] {
  const t = getMarketingText(locale).helpTopics;
  return helpTopics.map((h) => ({ slug: h.slug, title: t[h.slug]?.title ?? h.title, text: t[h.slug]?.text ?? h.text }));
}
