"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { STAFF_LANG_LABEL, STAFF_LANGS, st, type StaffLang } from "@/lib/staff/i18n";

/** Språkvelger i vaskeappen. Valget lagres på vaskeren og i cookie. */
export function LangPicker({ lang, dark = false }: { lang: StaffLang; dark?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <select
      aria-label={st(lang, "language")}
      value={lang}
      disabled={busy}
      onChange={async (e) => {
        setBusy(true);
        try {
          await fetch("/api/renhold/lang", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang: e.target.value }) });
          router.refresh();
        } finally {
          setBusy(false);
        }
      }}
      className={dark ? "h-9 rounded-lg bg-white/10 px-2 text-sm text-white ring-1 ring-white/30" : "h-9 rounded-lg bg-white px-2 text-sm ring-1 ring-sand-300"}
    >
      {STAFF_LANGS.map((l) => (
        <option key={l} value={l} className="text-ink">
          {STAFF_LANG_LABEL[l]}
        </option>
      ))}
    </select>
  );
}
