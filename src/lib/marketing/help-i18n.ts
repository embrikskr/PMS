/**
 * Hjelpeartiklene på alle språk. Norsk (./help.ts) er originalen og bestemmer hvilke artikler som finnes.
 * Oversettelsene ligger i ./help-text/<språk>.ts, med artikkelens slug som nøkkel. Mangler en artikkel
 * der, vises den norske.
 */
import type { Locale } from "@/i18n/config";
import { helpArticles, type HelpArticle } from "./help";
import sv from "./help-text/sv";
import da from "./help-text/da";
import fi from "./help-text/fi";
import en from "./help-text/en";

/** Teksten i en artikkel, uten slug og tema. Samme antall steg og avsnitt som den norske. */
export type HelpText = Omit<HelpArticle, "slug" | "topic">;

const translations: Record<Exclude<Locale, "nb">, Record<string, HelpText>> = { sv, da, fi, en };

export function getHelpArticles(locale: Locale): HelpArticle[] {
  if (locale === "nb") return helpArticles;
  const t = translations[locale];
  return helpArticles.map((a) => (t[a.slug] ? { slug: a.slug, topic: a.topic, ...t[a.slug] } : a));
}

export function getHelpArticle(slug: string, locale: Locale): HelpArticle | undefined {
  return getHelpArticles(locale).find((a) => a.slug === slug);
}

/** Faste tekster på artikkelsiden. */
export const helpLabels: Record<Locale, { center: string; help: string; stuck: string; writeSupport: string; weHelp: string; moreAbout: (topic: string) => string }> = {
  nb: { center: "Hjelpesenter", help: "Hjelp", stuck: "Står du fast?", writeSupport: "Skriv til support", weHelp: ", så hjelper vi deg.", moreAbout: (t) => `Mer om ${t.toLowerCase()}` },
  sv: { center: "Hjälpcenter", help: "Hjälp", stuck: "Har du kört fast?", writeSupport: "Skriv till supporten", weHelp: ", så hjälper vi dig.", moreAbout: (t) => `Mer om ${t.toLowerCase()}` },
  da: { center: "Hjælpecenter", help: "Hjælp", stuck: "Sidder du fast?", writeSupport: "Skriv til support", weHelp: ", så hjælper vi dig.", moreAbout: (t) => `Mere om ${t.toLowerCase()}` },
  fi: { center: "Ohjekeskus", help: "Ohjeet", stuck: "Jäikö jokin epäselväksi?", writeSupport: "Kirjoita tukeen", weHelp: ", niin autamme.", moreAbout: (t) => `Lisää aiheesta: ${t}` },
  en: { center: "Help centre", help: "Help", stuck: "Stuck?", writeSupport: "Write to support", weHelp: " and we will help you.", moreAbout: (t) => `More about ${t.toLowerCase()}` },
};
