"use client";
import { LANG_NAMES, LANGS } from "@/lib/booking/i18n";
import type { GuestLang } from "@/lib/guest-lang";

/** Språkvelger for sider gjesten ser. Setter cookien guest_lang og ?lang= i adressen. */
export function LangSwitcher({ lang, label }: { lang: GuestLang; label: string }) {
  return (
    <select
      aria-label={label}
      value={lang}
      onChange={(e) => {
        const next = e.target.value;
        document.cookie = `guest_lang=${next}; path=/; max-age=31536000; samesite=lax`;
        const url = new URL(window.location.href);
        url.searchParams.set("lang", next);
        window.location.assign(url.toString());
      }}
      className="h-9 cursor-pointer rounded-lg bg-transparent px-2 text-sm text-ink ring-1 ring-sand-300 outline-none focus:ring-2"
    >
      {LANGS.map((l) => (
        <option key={l} value={l}>
          {LANG_NAMES[l]}
        </option>
      ))}
    </select>
  );
}
