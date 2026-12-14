"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { Search } from "lucide-react";
import type { Integration } from "@/lib/marketing/content";
import type { LocalizedIntegration } from "@/lib/marketing/i18n";
import { BrandIcon } from "./ChannelLogos";

type Category = Integration["category"];
const cats: Category[] = ["Kanaler", "Betaling", "Regnskap", "Drift"];

/** Tekstene kommer ferdig oversatt fra siden (serveren), så bare ett språk sendes til nettleseren. */
export function IntegrationGrid({
  items,
  labels,
}: {
  items: LocalizedIntegration[];
  labels: { all: string; categories: Record<Category, string>; searchLabel: string; searchPlaceholder: string; empty: string };
}) {
  const [cat, setCat] = useState<Category | null>(null);
  const [q, setQ] = useState("");
  const list = useMemo(
    () => items.filter((i) => (!cat || i.category === cat) && i.name.toLowerCase().includes(q.toLowerCase())),
    [items, cat, q],
  );
  return (
    <div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {([null, ...cats] as (Category | null)[]).map((c) => (
            <button
              key={c ?? "alle"}
              type="button"
              onClick={() => setCat(c)}
              aria-pressed={c === cat}
              className={clsx("rounded-md px-3.5 py-2 text-sm font-medium", c === cat ? "bg-fjord-800 text-white" : "bg-white text-fjord-800 ring-1 ring-fjord-800/10 hover:ring-fjord-800/25")}
            >
              {c ? labels.categories[c] : labels.all}
            </button>
          ))}
        </div>
        <label className="relative">
          <span className="sr-only">{labels.searchLabel}</span>
          <Search className="absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={labels.searchPlaceholder}
            className="w-full rounded-full bg-white py-2.5 pr-4 pl-10 text-sm ring-1 ring-fjord-800/10 outline-none focus:ring-fjord-500 lg:w-64"
          />
        </label>
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((i) => (
          <Card key={i.key} i={i} />
        ))}
        {list.length === 0 && <p className="text-muted">{labels.empty}</p>}
      </div>
    </div>
  );
}

function Card({ i }: { i: LocalizedIntegration }) {
  return (
    <div className="flex gap-4 rounded-lg bg-white p-6 ring-1 ring-fjord-800/5">
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-sand-100">
        {i.icon ? (
          <BrandIcon name={i.icon} className="h-8 w-8" />
        ) : (
          <span className="text-lg font-bold" style={{ color: i.color }}>
            {i.key === "Flere kanaler" ? "+" : i.name.slice(0, 2)}
          </span>
        )}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-fjord-900">{i.name}</p>
          <span className={clsx("rounded px-1.5 py-0.5 text-[11px] font-medium", i.available ? "bg-fjord-50 text-fjord-700" : "bg-sol-50 text-sol-600")}>
            {i.statusLabel}
          </span>
        </div>
        <p className="text-xs text-muted">{i.categoryLabel}</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">{i.text}</p>
      </div>
    </div>
  );
}
