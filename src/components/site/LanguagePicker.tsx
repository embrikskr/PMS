"use client";
import { useRouter } from "next/navigation";
import { LOCALE_COOKIE, locales, localeNames, type Locale } from "@/i18n/config";

export function LanguagePicker({ locale, label }: { locale: Locale; label: string }) {
  const router = useRouter();
  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <span className="text-[var(--muted)]">{label}</span>
      <select
        value={locale}
        onChange={(e) => {
          document.cookie = `${LOCALE_COOKIE}=${e.target.value as Locale}; path=/; max-age=31536000; samesite=lax`;
          router.refresh();
        }}
        className="cursor-pointer rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1 text-[var(--fg)]"
      >
        {locales.map((l) => (
          <option key={l} value={l}>{localeNames[l]}</option>
        ))}
      </select>
    </label>
  );
}
