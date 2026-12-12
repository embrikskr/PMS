"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { Search } from "lucide-react";
import { integrations, type Integration } from "@/lib/marketing/content";
import { BrandIcon } from "./ChannelLogos";

const cats = ["Alle", "Kanaler", "Betaling", "Kommunikasjon", "Regnskap", "Automatisering", "Drift"] as const;

export function IntegrationGrid() {
  const [cat, setCat] = useState<(typeof cats)[number]>("Alle");
  const [q, setQ] = useState("");
  const list = useMemo(
    () => integrations.filter((i) => (cat === "Alle" || i.category === cat) && i.name.toLowerCase().includes(q.toLowerCase())),
    [cat, q],
  );
  return (
    <div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {cats.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={clsx("rounded-full px-4 py-2 text-sm font-medium", c === cat ? "bg-fjord-800 text-white" : "bg-white text-fjord-800 ring-1 ring-fjord-800/10 hover:ring-fjord-800/25")}
            >
              {c}
            </button>
          ))}
        </div>
        <label className="relative">
          <span className="sr-only">Søk etter integrasjon</span>
          <Search className="absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Søk …"
            className="w-full rounded-full bg-white py-2.5 pr-4 pl-10 text-sm ring-1 ring-fjord-800/10 outline-none focus:ring-fjord-500 lg:w-64"
          />
        </label>
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((i) => (
          <Card key={i.name} i={i} />
        ))}
        {list.length === 0 && <p className="text-muted">Ingen treff. Savner du en integrasjon? Si fra til oss.</p>}
      </div>
    </div>
  );
}

function Card({ i }: { i: Integration }) {
  return (
    <div className="flex gap-4 rounded-3xl bg-white p-6 ring-1 ring-fjord-800/5">
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sand-100">
        {i.icon ? (
          <BrandIcon name={i.icon} className="h-8 w-8" />
        ) : (
          <span className="text-lg font-bold" style={{ color: i.color }}>
            {i.name.slice(0, 2)}
          </span>
        )}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-fjord-900">{i.name}</p>
          <span className={clsx("rounded-full px-2 py-0.5 text-[11px] font-medium", i.status === "Tilgjengelig" ? "bg-fjord-50 text-fjord-700" : "bg-sol-50 text-sol-600")}>
            {i.status}
          </span>
        </div>
        <p className="text-xs text-muted">{i.category}</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">{i.text}</p>
      </div>
    </div>
  );
}
