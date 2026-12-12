"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Globe } from "lucide-react";
import { locales, localeNames, isLocale } from "@/i18n/config";
import { saveLocale, useI18n } from "@/i18n/client";

/** Nedtrekksliste for språk. Lagrer valget i en informasjonskapsel og laster siden på nytt fra serveren. */
export function LanguageSwitcher({ tone = "dark", className }: { tone?: "dark" | "light"; className?: string }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className={clsx("relative inline-flex items-center gap-1.5 text-sm", tone === "light" ? "text-fjord-200" : "text-fjord-900", pending && "opacity-60", className)}>
      <Globe className="h-4 w-4" aria-hidden />
      <span className="sr-only">{t.common.language}</span>
      <select
        value={locale}
        onChange={(e) => {
          const next = e.target.value;
          if (!isLocale(next)) return;
          saveLocale(next);
          start(() => router.refresh());
        }}
        className={clsx(
          "cursor-pointer appearance-none rounded-md bg-transparent py-1.5 pr-2 pl-0.5 font-medium outline-none focus-visible:ring-2 focus-visible:ring-sol-400",
          tone === "light" ? "hover:text-white [&>option]:text-fjord-900" : "hover:text-fjord-700",
        )}
      >
        {locales.map((l) => (
          <option key={l} value={l}>
            {localeNames[l]}
          </option>
        ))}
      </select>
    </label>
  );
}
