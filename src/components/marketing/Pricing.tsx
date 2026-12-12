"use client";

import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Check, Minus } from "lucide-react";
import { useI18n } from "@/i18n/client";

type PlanKey = "start" | "proff" | "byra";

const plans: { key: PlanKey; price?: number; href: string; popular?: boolean }[] = [
  { key: "start", price: 149, href: "/registrer?pakke=start" },
  { key: "proff", href: "/demo?pakke=proff", popular: true },
  { key: "byra", href: "/demo?pakke=byra" },
];

export function PricingCards() {
  const [yearly, setYearly] = useState(false);
  const { t } = useI18n();
  const pt = t.pricing;
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {plans.map(({ key, ...p }) => {
        const pl = pt.plans[key];
        return (
        <div
          key={key}
          className={clsx(
            "relative flex flex-col rounded-lg p-8",
            p.popular ? "bg-fjord-800 text-white" : "bg-white ring-1 ring-fjord-800/10",
          )}
        >
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-display text-2xl font-semibold">{pt.planNames[key]}</h3>
            <span className={clsx("text-sm font-medium", p.popular ? "text-sol-300" : "text-fjord-600")}>{pl.who}</span>
          </div>
          <p className={clsx("mt-2 min-h-[3rem] text-sm", p.popular ? "text-fjord-100" : "text-muted")}>{pl.text}</p>

          {p.price ? (
            <div className="mt-6">
              <p className="flex items-baseline gap-1.5">
                <span className="font-display text-5xl font-semibold">{yearly ? Math.round((p.price * 10) / 12) : p.price}</span>
                <span className="text-sm text-muted">{pt.perUnit}</span>
              </p>
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-muted">
                <input type="checkbox" checked={yearly} onChange={(e) => setYearly(e.target.checked)} className="accent-fjord-700" />
                {pt.yearly}
              </label>
            </div>
          ) : (
            <div className="mt-6">
              <p className="font-display text-3xl font-semibold">{pt.onRequest}</p>
              <p className={clsx("mt-3 text-sm", p.popular ? "text-fjord-100" : "text-muted")}>
                {pt.onRequestText}
              </p>
            </div>
          )}

          <Link
            href={p.href}
            className={clsx(
              "mt-8 rounded-lg px-5 py-3 text-center font-medium transition",
              p.popular ? "bg-sol-400 text-fjord-950 hover:bg-sol-300" : "bg-fjord-800 text-white hover:bg-fjord-700",
            )}
          >
            {key === "start" ? t.common.getStarted : pt.requestQuote}
          </Link>
          <ul className="mt-8 space-y-3 text-sm">
            {pl.features.map((f) => (
              <li key={f} className="flex gap-3">
                <Check className={clsx("h-5 w-5 shrink-0", p.popular ? "text-sol-300" : "text-fjord-500")} aria-hidden />
                {f}
              </li>
            ))}
          </ul>
        </div>
        );
      })}
    </div>
  );
}

export function CompareTable() {
  const { t } = useI18n();
  const pt = t.pricing;
  const cell = (v: boolean | string) =>
    v === true ? <Check className="mx-auto h-5 w-5 text-fjord-500" aria-label={pt.included} /> : v === false ? <Minus className="mx-auto h-5 w-5 text-fjord-200" aria-label={pt.notIncluded} /> : <span className="text-sm text-fjord-900">{v}</span>;
  return (
    <div className="overflow-x-auto rounded-lg bg-white ring-1 ring-fjord-800/10">
      <table className="w-full min-w-[640px] text-left">
        <colgroup><col /><col className="w-1/6" /><col className="w-1/6" /><col className="w-1/6" /></colgroup>
        <thead>
          <tr className="border-b border-fjord-800/10">
            <th className="p-5 text-sm font-medium text-muted">{pt.feature}</th>
            {[pt.planNames.start, pt.planNames.proff, pt.planNames.byra].map((h) => (
              <th key={h} className="p-5 text-center font-display text-lg font-semibold text-fjord-900">{h}</th>
            ))}
          </tr>
        </thead>
        {pt.compare.map((g) => (
          <tbody key={g.name}>
            <tr className="border-b border-fjord-800/10 bg-sand-50">
              <th colSpan={4} scope="colgroup" className="px-5 pt-6 pb-3 text-xs font-semibold tracking-[0.14em] text-fjord-500 uppercase">
                {g.name}
              </th>
            </tr>
            {g.rows.map((r) => (
              <tr key={r[0]} className="border-b border-fjord-800/5">
                <td className="px-5 py-3.5 text-sm text-fjord-900">{r[0]}</td>
                <td className="px-5 py-3.5 text-center">{cell(r[1])}</td>
                <td className="bg-fjord-50/50 px-5 py-3.5 text-center">{cell(r[2])}</td>
                <td className="px-5 py-3.5 text-center">{cell(r[3])}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
