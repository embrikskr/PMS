"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { MessageCircle, Sparkles, TrendingUp, BarChart3 } from "lucide-react";
import { useI18n } from "@/i18n/client";

const meta = [
  { key: "gjest", icon: MessageCircle },
  { key: "pris", icon: TrendingUp },
  { key: "drift", icon: BarChart3 },
];

export function AiDemo() {
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(0);
  const { t } = useI18n();
  const scenarios = t.aiDemo.scenarios.map((sc, i) => ({ ...sc, ...meta[i], user: { who: sc.who, text: sc.text } }));
  const s = scenarios[active];

  useEffect(() => {
    setShown(0);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setShown(s.los.length);
      return;
    }
    let t: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      t = setInterval(() => {
        setShown((n) => {
          if (n >= s.los.length) {
            if (t) clearInterval(t);
            return n;
          }
          return n + 3;
        });
      }, 18);
    }, 600);
    return () => {
      clearTimeout(start);
      if (t) clearInterval(t);
    };
  }, [active, s.los]);

  return (
    <div className="rounded-lg bg-fjord-900 p-2 ring-1 ring-white/10">
      <div className="flex flex-wrap gap-1 p-1">
        {scenarios.map((sc, i) => (
          <button
            key={sc.key}
            type="button"
            onClick={() => setActive(i)}
            className={clsx(
              "inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition",
              i === active ? "bg-white text-fjord-900" : "text-fjord-100 hover:bg-white/10",
            )}
          >
            <sc.icon className="h-4 w-4" aria-hidden />
            {sc.label}
          </button>
        ))}
      </div>
      <div className="mt-1 min-h-[300px] rounded-lg bg-white p-5 sm:p-6">
        <p className="text-xs font-medium text-muted">{s.user.who}</p>
        <p className="mt-1.5 max-w-[85%] rounded-lg rounded-tl-sm bg-sand-100 px-4 py-3 text-ink">{s.user.text}</p>
        <div className="mt-5 flex justify-end">
          <div className={clsx(s.key === "drift" ? "w-full" : "max-w-[90%]")}>
            <p className="flex items-center justify-end gap-1.5 text-xs font-semibold text-sol-500">
              <Sparkles className="h-3.5 w-3.5" aria-hidden /> Polaris AI
            </p>
            <p className="mt-1.5 rounded-lg rounded-tr-sm bg-fjord-800 px-4 py-3 leading-relaxed text-white" aria-live="polite">
              {s.los.slice(0, shown)}
              {shown < s.los.length && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-sol-300 align-middle" />}
            </p>
            {s.key === "drift" && shown >= s.los.length && <DriftTable head={t.aiDemo.driftTable.head} rows={t.aiDemo.driftTable.rows} />}
            <p className="mt-2 text-right text-xs text-muted">{s.note}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Svaret på «Spør om driften» som en liten tabell. Raden der noe mangler er merket. */
function DriftTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="mt-2 overflow-x-auto rounded-lg ring-1 ring-fjord-800/10">
      <table className="w-full text-left text-sm">
        <thead className="bg-tint text-xs text-fjord-900">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-3 py-2 font-semibold whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const missing = r[r.length - 1];
            return (
              <tr key={r[1]} className={clsx("border-t border-fjord-800/10", missing && "bg-sol-50")}>
                {r.slice(0, -1).map((c, i) => (
                  <td key={i} className={clsx("px-3 py-2 whitespace-nowrap", i === 1 ? "font-medium text-fjord-900" : "text-ink")}>{c}</td>
                ))}
                <td className="px-3 py-2 whitespace-nowrap">
                  {missing ? <span className="font-medium text-sol-600">{missing}</span> : <span className="text-muted">–</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
