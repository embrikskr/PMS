"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import clsx from "clsx";
import type { SiteText } from "@/lib/site/i18n";

type Values = { inn: string; ut: string; gjester: string; sted: string };

/** Søk med datoer og antall gjester. Sendes til enhetslisten. */
export function SearchForm({
  action,
  t,
  defaults,
  showPlace,
  guestLabels,
  compact,
  lang,
}: {
  action: string;
  t: Pick<SiteText, "where" | "checkIn" | "checkOut" | "guests" | "search">;
  defaults?: Partial<Values>;
  showPlace: boolean;
  /** Etiketter for 1, 2, … gjester (funksjoner kan ikke sendes til klientkomponenter). */
  guestLabels: string[];
  compact?: boolean;
  /** Settes når språket er valgt i adressen, så søket beholder det. */
  lang?: string;
}) {
  const router = useRouter();
  const [f, setF] = useState<Values>({ inn: "", ut: "", gjester: "2", sted: "", ...defaults });
  const today = new Date().toISOString().slice(0, 10);
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
    if (lang) q.set("lang", lang);
    router.push(`${action}?${q}`);
  }
  const field = "h-11 w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--fg)] outline-none focus:border-[var(--p)]";
  const lab = "mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]";
  return (
    <form
      onSubmit={submit}
      className={clsx(
        "grid gap-3 rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 text-[var(--fg)] shadow-[0_10px_30px_-12px_rgba(0,0,0,0.25)]",
        showPlace ? "sm:grid-cols-[1.3fr_1fr_1fr_0.8fr_auto]" : "sm:grid-cols-[1fr_1fr_0.8fr_auto]",
        compact && "shadow-none",
      )}
    >
      {showPlace && (
        <label className="block">
          <span className={lab}>{t.where}</span>
          <input className={field} value={f.sted} onChange={(e) => setF({ ...f, sted: e.target.value })} />
        </label>
      )}
      <label className="block">
        <span className={lab}>{t.checkIn}</span>
        <input type="date" min={today} className={field} value={f.inn} onChange={(e) => setF({ ...f, inn: e.target.value, ut: f.ut && f.ut <= e.target.value ? "" : f.ut })} />
      </label>
      <label className="block">
        <span className={lab}>{t.checkOut}</span>
        <input type="date" min={f.inn || today} className={field} value={f.ut} onChange={(e) => setF({ ...f, ut: e.target.value })} />
      </label>
      <label className="block">
        <span className={lab}>{t.guests}</span>
        <select className={field} value={f.gjester} onChange={(e) => setF({ ...f, gjester: e.target.value })}>
          {guestLabels.map((label, i) => (
            <option key={i + 1} value={i + 1}>{label}</option>
          ))}
        </select>
      </label>
      <button className="mt-auto flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--p)] px-6 text-sm font-semibold text-[var(--on-p)] transition hover:opacity-90">
        <Search className="h-4 w-4" /> {t.search}
      </button>
    </form>
  );
}
