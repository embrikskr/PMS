"use client";

import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/client";

/** Sider som er oversatt til alle språk. Andre sider viser en liten beskjed om at de bare finnes på norsk. */
const translated = new Set(["/", "/priser"]);

export function LanguageNotice() {
  const { locale, t } = useI18n();
  const path = usePathname();
  if (locale === "nb" || translated.has(path)) return null;
  return <p className="bg-sol-50 px-5 py-2 text-center text-sm text-fjord-900">{t.common.notTranslated}</p>;
}
