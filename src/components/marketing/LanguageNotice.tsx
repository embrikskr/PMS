"use client";

import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import { messages } from "@/i18n/messages";
import { isNorwegianOnlyPath, localizedPath, stripLocalePrefix } from "@/i18n/routing";

/**
 * Juridiske sider, blogg og hjelpeartikler finnes bare på norsk. Besøkende som har valgt et annet språk
 * (i språkvelgeren, eller som kom hit fra /sv, /da, /fi eller /en) får en kort beskjed på sitt språk
 * og en lenke tilbake til forsiden på det språket. Vises ikke på oversatte sider.
 */
export function LanguageNotice({ preferred }: { preferred: Locale | null }) {
  const { locale } = useI18n();
  const path = stripLocalePrefix(usePathname());
  const lang = locale !== "nb" ? locale : preferred;
  if (!lang || lang === "nb" || !isNorwegianOnlyPath(path)) return null;
  const c = messages[lang].common;
  return (
    <p lang={lang} className="bg-sol-50 px-5 py-2 text-center text-sm text-fjord-900">
      {c.notTranslated}{" "}
      {/* Vanlig lenke: full sidelasting, så topp og bunn også bytter språk. */}
      <a href={localizedPath("/", lang)} className="font-medium underline">
        {c.backToLocale}
      </a>
    </p>
  );
}
