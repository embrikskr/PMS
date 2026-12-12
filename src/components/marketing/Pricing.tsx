"use client";

import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Check, Minus } from "lucide-react";

type Plan = {
  key: string;
  name: string;
  who: string;
  text: string;
  price?: number;
  cta: string;
  href: string;
  popular?: boolean;
  features: string[];
};

const plans: Plan[] = [
  {
    key: "start",
    name: "Start",
    who: "1–3 enheter",
    price: 149,
    text: "For deg som leier ut én til tre enheter, enten det er leiligheter, feriehus eller hytter.",
    cta: "Prøv gratis",
    href: "/registrer?pakke=start",
    features: ["Kalendersynk med Airbnb, Booking.com og Vrbo", "Multikalender", "Felles innboks og automatiske meldinger", "Digital gjesteguide", "Los foreslår svar til gjestene", "Support på e-post"],
  },
  {
    key: "proff",
    name: "Proff",
    who: "4–19 enheter",
    text: "For deg som driver utleie som en bedrift, med eget team eller innleid renhold.",
    cta: "Be om tilbud",
    href: "/demo?pakke=proff",
    popular: true,
    features: ["Alt i Start", "API-tilkobling til kanalene", "Los med autopilot", "Dynamisk prising", "Direktebooking med Vipps og kort", "Renhold og oppgaver med mobilapp", "Smartlås-koder", "Support på chat"],
  },
  {
    key: "byra",
    name: "Byrå",
    who: "20 enheter eller flere",
    text: "For utleiebyråer som drifter for mange eiere.",
    cta: "Be om tilbud",
    href: "/demo?pakke=byra",
    features: ["Alt i Proff", "Eierportal og automatiske oppgjør", "Roller og tilganger for teamet", "Åpent API og webhooks", "Regnskapsintegrasjoner", "Egen kontaktperson", "Gratis flytting og opplæring"],
  },
];

export function PricingCards() {
  const [yearly, setYearly] = useState(false);
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {plans.map((p) => (
        <div
          key={p.key}
          className={clsx(
            "relative flex flex-col rounded-lg p-8",
            p.popular ? "bg-fjord-800 text-white" : "bg-white ring-1 ring-fjord-800/10",
          )}
        >
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-display text-2xl font-semibold">{p.name}</h3>
            <span className={clsx("text-sm font-medium", p.popular ? "text-sol-300" : "text-fjord-600")}>{p.who}</span>
          </div>
          <p className={clsx("mt-2 min-h-[3rem] text-sm", p.popular ? "text-fjord-100" : "text-muted")}>{p.text}</p>

          {p.price ? (
            <div className="mt-6">
              <p className="flex items-baseline gap-1.5">
                <span className="font-display text-5xl font-semibold">{yearly ? Math.round((p.price * 10) / 12) : p.price}</span>
                <span className="text-sm text-muted">kr per enhet i måneden</span>
              </p>
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-muted">
                <input type="checkbox" checked={yearly} onChange={(e) => setYearly(e.target.checked)} className="accent-fjord-700" />
                Betal årlig og få to måneder gratis
              </label>
            </div>
          ) : (
            <div className="mt-6">
              <p className="font-display text-3xl font-semibold">Pris etter avtale</p>
              <p className={clsx("mt-3 text-sm", p.popular ? "text-fjord-100" : "text-muted")}>
                Vi setter prisen ut fra antall enheter og hva dere trenger.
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
      ))}
    </div>
  );
}

const rows: [string, boolean | string, boolean | string, boolean | string][] = [
  ["Enheter", "1–3", "4–19", "20 eller flere"],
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
  ["Pris", "149 kr per enhet", "Etter avtale", "Etter avtale"],
];

export function CompareTable() {
  const cell = (v: boolean | string) =>
    v === true ? <Check className="mx-auto h-5 w-5 text-fjord-500" aria-label="Inkludert" /> : v === false ? <Minus className="mx-auto h-5 w-5 text-fjord-200" aria-label="Ikke inkludert" /> : <span className="text-sm text-fjord-900">{v}</span>;
  return (
    <div className="overflow-x-auto rounded-lg bg-white ring-1 ring-fjord-800/10">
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
