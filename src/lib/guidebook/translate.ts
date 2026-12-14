/**
 * Oversettelser av vertens guidetekst (rene funksjoner, testet). Selve AI-kallet ligger i ai-translate.ts.
 * Fast tekst i guiden (knapper, overskrifter) har egne oversettelser i guest-i18n.ts.
 */
import type { GuideSection, GuideTranslation, GuideTranslations, PublicGuidebook } from "./types";

type Content = { title: string; intro: string; sections: Pick<GuideSection, "id" | "title" | "body" | "items" | "hidden">[] };

/** Det som skal oversettes: tittel, ingress og synlige seksjoner (titler, tekst, steder). */
export function translatableContent(g: Content) {
  return {
    title: g.title,
    intro: g.intro,
    sections: g.sections
      .filter((s) => !s.hidden)
      .map((s) => ({
        id: s.id,
        title: s.title,
        body: s.body,
        items: (s.items ?? []).map((it) => ({ name: it.name, description: it.description ?? "", category: it.category ?? "" })),
      })),
  };
}

/** Kort hash (FNV-1a) av originalteksten. Endrer verten teksten, blir oversettelsen merket utdatert. */
export function sourceHash(g: Content): string {
  const s = JSON.stringify(translatableContent(g));
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

export function isStale(tr: GuideTranslation | undefined, g: Content): boolean {
  return !tr || tr.sourceHash !== sourceHash(g);
}

/**
 * Hvilket språk innholdet vises på: gjestens språk hvis guiden er skrevet på det eller er oversatt til det,
 * ellers engelsk hvis den finnes, ellers originalen.
 */
export function contentLanguage(guestLang: string, original: string, translations: GuideTranslations | undefined): string {
  if (guestLang === original) return original;
  if (translations?.[guestLang]) return guestLang;
  if (original !== "en" && translations?.en) return "en";
  return original;
}

/** Legger oversettelsen over originalen. Seksjoner uten oversettelse beholder originalteksten. */
export function applyTranslation(guide: PublicGuidebook, tr: GuideTranslation | undefined, lang: string): PublicGuidebook {
  if (!tr) return { ...guide, shownLanguage: guide.language };
  return {
    ...guide,
    title: tr.title || guide.title,
    intro: tr.intro || guide.intro,
    shownLanguage: lang,
    sections: guide.sections.map((s) => {
      const t = tr.sections[s.id];
      if (!t) return s;
      return {
        ...s,
        title: t.title || s.title,
        body: t.body ?? s.body,
        items: s.items?.map((it, i) => {
          const ti = t.items?.[i];
          return ti ? { ...it, description: ti.description || it.description, category: ti.category || it.category } : it;
        }),
      };
    }),
  };
}

/** Gjør AI-svaret om til en lagret oversettelse. Seksjoner AI-en ikke kjenner igjen, droppes. */
export function toTranslation(
  out: { title: string; intro: string; sections: { id: string; title: string; body: string; items?: { name: string; description?: string; category?: string }[] }[] },
  g: Content,
  now = new Date(),
): GuideTranslation {
  const ids = new Set(g.sections.map((s) => s.id));
  const sections: GuideTranslation["sections"] = {};
  for (const s of out.sections) if (ids.has(s.id)) sections[s.id] = { title: s.title, body: s.body, items: s.items };
  return { title: out.title, intro: out.intro, sections, translatedAt: now.toISOString(), sourceHash: sourceHash(g) };
}
