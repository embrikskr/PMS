"use client";

import { useState } from "react";
import clsx from "clsx";
import { ArrowRight } from "lucide-react";
import { LocalLink } from "./LocalLink";
import { ProductShot } from "./ProductShot";

type Item = { slug: string; name: string; summary: string };

/** Funksjonsliste til venstre, stort skjermbilde av den valgte funksjonen til høyre. */
export function FeatureShowcase({ items, readMore }: { items: Item[]; readMore: string }) {
  const [active, setActive] = useState(items[0]?.slug);
  return (
    <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:gap-14">
      <ul className="divide-y divide-fjord-800/10 border-y border-fjord-800/10">
        {items.map((f) => {
          const on = f.slug === active;
          return (
            <li key={f.slug}>
              <button
                type="button"
                onClick={() => setActive(f.slug)}
                onMouseEnter={() => setActive(f.slug)}
                aria-pressed={on}
                className={clsx("w-full py-5 text-left transition-colors", on ? "text-fjord-950" : "text-fjord-950/45 hover:text-fjord-950/80")}
              >
                <span className="block font-display text-2xl font-semibold">{f.name}</span>
                <span className={clsx("mt-1.5 leading-relaxed text-muted", on ? "block" : "hidden")}>{f.summary}</span>
              </button>
              {on && (
                <LocalLink href={`/funksjoner/${f.slug}`} className="mb-5 inline-flex items-center gap-1 text-sm font-semibold text-fjord-900 hover:underline">
                  {readMore} <ArrowRight className="h-4 w-4" aria-hidden />
                </LocalLink>
              )}
              {/* På mobil vises bildet rett under den valgte funksjonen. */}
              {on && <ProductShot slug={f.slug} className="mb-6 rounded-sm lg:hidden" />}
            </li>
          );
        })}
      </ul>
      <div className="hidden lg:block">
        <div className="sticky top-28">
          <ProductShot slug={active ?? ""} className="rounded-sm shadow-xl shadow-fjord-950/10" sizes="60vw" />
        </div>
      </div>
    </div>
  );
}
