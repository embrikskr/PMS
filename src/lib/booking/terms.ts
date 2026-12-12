/**
 * Vilkårene gjesten godtar før betaling. Vertens egen tekst hvis den finnes
 * (organizations.settings.booking_terms), ellers standardmalen fra src/lib/legal.
 */
import type { GuestLang } from "@/lib/guest-lang";
import { hostTermsTemplate } from "@/lib/legal/host-terms-template";
import { bt } from "./i18n";
import type { BookingSite } from "./types";

export interface TermsDoc {
  title: string;
  /** true når teksten er vertens egen. */
  custom: boolean;
  sections: { heading?: string; paragraphs: string[]; list?: string[] }[];
}

export function hostTerms(site: Pick<BookingSite, "name" | "email" | "phone" | "termsText">, lang: GuestLang, cancellationLines: string[]): TermsDoc {
  const t = bt(lang);
  if (site.termsText?.trim()) {
    return {
      title: t.termsTitle,
      custom: true,
      sections: [
        { paragraphs: site.termsText.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean) },
        { heading: t.cancellationTitle, paragraphs: [], list: cancellationLines },
      ],
    };
  }
  try {
    // Malen finnes på norsk og engelsk. Andre språk får den engelske, med avbestillingsreglene på gjestens språk.
    const doc = hostTermsTemplate({ hostName: site.name, lang: lang === "nb" ? "nb" : "en", contact: site.email ?? site.phone ?? undefined, cancellationLines });
    return { title: lang === "nb" || lang === "en" ? doc.title : t.termsTitle, custom: false, sections: doc.sections };
  } catch {
    return { title: t.termsTitle, custom: false, sections: [{ paragraphs: t.termsFallback }, { heading: t.cancellationTitle, paragraphs: [], list: cancellationLines }] };
  }
}
