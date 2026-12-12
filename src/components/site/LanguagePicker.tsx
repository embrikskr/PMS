"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { GUEST_LANGS, GUEST_LANG_COOKIE, GUEST_LANG_NAMES, type GuestLang } from "@/lib/guest-lang";

/** Språkvelger for gjesten. Husker valget i en informasjonskapsel og setter ?lang= i adressen. */
export function LanguagePicker({ lang, label }: { lang: GuestLang; label: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <span className="text-[var(--muted)]">{label}</span>
      <select
        value={lang}
        onChange={(e) => {
          const next = e.target.value as GuestLang;
          document.cookie = `${GUEST_LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
          const q = new URLSearchParams(params.toString());
          q.set("lang", next);
          router.replace(`${pathname}?${q}`);
          router.refresh();
        }}
        className="cursor-pointer rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1 text-[var(--fg)]"
      >
        {GUEST_LANGS.map((l) => (
          <option key={l} value={l} lang={l}>{GUEST_LANG_NAMES[l]}</option>
        ))}
      </select>
    </label>
  );
}
