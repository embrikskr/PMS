"use client";

import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Check, Minus } from "lucide-react";

const plans = [
  {
    key: "start",
    name: "Start",
    price: 149,
    min: 1,
    text: "For deg med én til tre enheter som vil ha kontroll.",
    cta: "Prøv gratis",
    href: "/registrer?pakke=start",
    features: ["Kalendersynk med iCal", "Multikalender", "Felles innboks og automatiske meldinger", "Digital gjesteguide", "AI-forslag til meldinger", "Norsk support på e-post"],
  },
  {
    key: "proff",
    name: "Proff",
    price: 249,
    min: 1,
    text: "Alt du trenger for å drive utleie profesjonelt.",
    cta: "Prøv gratis",
    href: "/registrer?pakke=proff",
    popular: true,
    features: ["Alt i Start", "API-tilkobling til Airbnb, Booking.com og Vrbo", "Los AI med autopilot", "Dynamisk prising", "Direktebooking med Vipps og kort", "Renhold og oppgaver med mobilapp", "Smartlås-koder", "Support på chat"],
  },
  {
    key: "byra",
    name: "Byrå",
    price: 199,
    min: 20,
    text: "For utleiebyråer og team med mange eiere.",
    cta: "Snakk med salg",
    href: "/demo?pakke=byra",
    features: ["Alt i Proff", "Eierportal og automatiske oppgjør", "Roller og tilganger for teamet", "Åpent API og webhooks", "Regnskapsintegrasjoner", "Egen kontaktperson", "Gratis flytting og opplæring"],
  },
];

const nok = (n: number) => new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 0 }).format(n);

export function PricingCards() {
  const [yearly, setYearly] = useState(true);
  const [units, setUnits] = useState(5);
  const factor = yearly ? 10 / 12 : 1;

  return (
    <div>
      <div className="flex flex-col items-center gap-8">
        <div className="inline-flex rounded-full bg-white p-1 ring-1 ring-fjord-800/10" role="radiogroup" aria-label="Betalingsperiode">
          {[
            { v: false, l: "Månedlig" },
            { v: true, l: "Årlig – 2 mnd gratis" },
          ].map((o) => (
            <button
              key={o.l}
              type="button"
              role="radio"
              aria-checked={yearly === o.v}
              onClick={() => setYearly(o.v)}
              className={clsx("rounded-full px-5 py-2 text-sm font-medium transition", yearly === o.v ? "bg-fjord-800 text-white" : "text-fjord-800")}
            >
              {o.l}
            </button>
          ))}
        </div>
        <div className="w-full max-w-md text-center">
          <label htmlFor="enheter" className="text-sm font-medium text-fjord-900">
            Antall enheter: <span className="font-display text-2xl font-semibold">{units}</span>
          </label>
          <input
            id="enheter"
            type="range"
            min={1}
            max={100}
            value={units}
            onChange={(e) => setUnits(Number(e.target.value))}
            className="mt-3 w-full accent-fjord-700"
          />
        </div>
      </div>

      <div className="mt-12 grid gap-5 lg:grid-cols-3">
        {plans.map((p) => {
          const per = Math.round(p.price * factor);
          const billed = Math.max(units, p.min);
          return (
            <div
              key={p.key}
              className={clsx(
                "relative flex flex-col rounded-3xl p-8",
                p.popular ? "bg-fjord-800 text-white shadow-2xl shadow-fjord-900/20" : "bg-white ring-1 ring-fjord-800/10",
              )}
            >
              {p.popular && <span className="absolute -top-3 left-8 rounded-full bg-sol-400 px-3 py-1 text-xs font-semibold text-fjord-950">Mest valgt</span>}
              <h3 className="font-display text-2xl font-semibold">{p.name}</h3>
              <p className={clsx("mt-2 text-sm", p.popular ? "text-fjord-100" : "text-muted")}>{p.text}</p>
              <p className="mt-6 flex items-baseline gap-1.5">
                <span className="font-display text-5xl font-semibold">{nok(per)}</span>
                <span className={clsx("text-sm", p.popular ? "text-fjord-100" : "text-muted")}>kr / enhet / mnd</span>
              </p>
              <p className={clsx("mt-2 text-sm", p.popular ? "text-fjord-200" : "text-muted")}>
                {nok(per * billed)} kr/mnd for {billed} enheter{p.min > 1 && units < p.min ? ` (minimum ${p.min})` : ""} · eks. mva
              </p>
              <Link
                href={p.href}
                className={clsx(
                  "mt-8 rounded-full px-5 py-3 text-center font-medium transition",
                  p.popular ? "bg-sol-400 text-fjord-950 hover:bg-sol-300" : "bg-fjord-800 text-white hover:bg-fjord-700",
                )}
              >
                {p.cta}
              </Link>
              <ul className="mt-8 space-y-3 text-sm">
                {p.features.map((f) => (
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
    </div>
  );
}

const rows: [string, boolean | string, boolean | string, boolean | string][] = [
  ["Enheter", "Ubegrenset", "Ubegrenset", "Fra 20"],
  ["Kalendersynk (iCal)", true, true, true],
  ["API-tilkobling til kanaler", false, true, true],
  ["Felles innboks", true, true, true],
  ["Automatiske meldinger", true, true, true],
  ["Los AI", "Forslag", "Full", "Full"],
  ["Dynamisk prising", false, true, true],
  ["Direktebooking-side", false, true, true],
  ["Vipps, MobilePay, Swish og kort", false, true, true],
  ["Renhold og oppgaver", "Enkel", true, true],
  ["Smartlås", false, true, true],
  ["Eierportal og oppgjør", false, false, true],
  ["Roller og tilganger", false, "3 brukere", "Ubegrenset"],
  ["Åpent API og webhooks", false, false, true],
  ["Support", "E-post", "Chat og e-post", "Egen kontaktperson"],
];

export function CompareTable() {
  const cell = (v: boolean | string) =>
    v === true ? <Check className="mx-auto h-5 w-5 text-fjord-500" aria-label="Inkludert" /> : v === false ? <Minus className="mx-auto h-5 w-5 text-fjord-200" aria-label="Ikke inkludert" /> : <span className="text-sm text-fjord-900">{v}</span>;
  return (
    <div className="overflow-x-auto rounded-3xl bg-white ring-1 ring-fjord-800/10">
      <table className="w-full min-w-[640px] text-left">
        <thead>
          <tr className="border-b border-fjord-800/10">
            <th className="p-5 text-sm font-medium text-muted">Funksjon</th>
            {["Start", "Proff", "Byrå"].map((h) => (
              <th key={h} className="p-5 text-center font-display text-lg font-semibold text-fjord-900">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]} className="border-b border-fjord-800/5 last:border-0">
              <td className="p-5 text-sm text-fjord-900">{r[0]}</td>
              <td className="p-5 text-center">{cell(r[1])}</td>
              <td className="bg-fjord-50/50 p-5 text-center">{cell(r[2])}</td>
              <td className="p-5 text-center">{cell(r[3])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
