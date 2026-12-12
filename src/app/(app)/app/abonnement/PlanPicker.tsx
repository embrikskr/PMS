"use client";
import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import clsx from "clsx";
import { Btn, Panel, Pill } from "@/components/payments/ui";
import { formatMoney } from "@/lib/billing/money";
import { SELF_SERVE_MAX_UNITS, planPrice, type BillingInterval, type Plan } from "@/lib/billing/plans";
import type { Subscription } from "@/lib/payments/types";
import { QuoteForm } from "./QuoteForm";

export function PlanPicker({
  plans,
  subscription,
  demo,
  pendingRequest,
  hasAgreement,
  hasOffer = false,
}: {
  hasOffer?: boolean;
  plans: Plan[];
  subscription: Subscription;
  demo: boolean;
  pendingRequest: boolean;
  hasAgreement: boolean;
}) {
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [requested, setRequested] = useState(pendingRequest);
  const [interval, setInterval] = useState<BillingInterval>(subscription.interval);
  const [units, setUnits] = useState(Math.max(1, subscription.units));
  const big = units > SELF_SERVE_MAX_UNITS;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function choose(plan: Plan) {
    setBusy(plan.id);
    setError(null);
    const res = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan: plan.id, interval, units }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Noe gikk galt");
      setBusy(null);
      return;
    }
    window.location.href = data.url;
  }

  async function portal() {
    setBusy("portal");
    const res = await fetch("/api/billing/portal", { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error);
      setBusy(null);
      return;
    }
    window.location.href = data.url;
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <div className="inline-flex rounded-md bg-sand-100 p-1 ring-1 ring-sand-200">
          {(["month", "year"] as const).map((i) => (
            <button
              key={i}
              onClick={() => setInterval(i)}
              className={clsx("cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium", interval === i ? "bg-white shadow-sm" : "text-muted")}
            >
              {i === "month" ? "Månedlig" : "Årlig"} {i === "year" && <span className="text-emerald-600">· 2 mnd gratis</span>}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          Enheter
          <input
            type="number"
            min={1}
            value={units}
            onChange={(e) => setUnits(Math.max(1, Number(e.target.value) || 1))}
            className="w-20 rounded-md border border-sand-300 px-2 py-1.5 text-sm tabular-nums"
          />
        </label>
        {(subscription.stripeCustomerId || demo) && (
          <Btn onClick={portal} disabled={busy !== null} className="ml-auto">
            Kort, kvitteringer og oppsigelse
          </Btn>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => {
          const current = subscription.plan === plan.id && subscription.status !== "canceled";
          const monthly = interval === "year" ? plan.pricePerUnitYearlyMonthly : plan.pricePerUnitMonthly;
          const total = planPrice(plan, units, interval);
          const tooMany = plan.selfServe && plan.maxUnits !== null && units > plan.maxUnits;
          return (
            <Panel key={plan.id} className={clsx("flex flex-col p-6", plan.highlighted && "ring-2 ring-fjord-500")}>
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-semibold text-fjord-900">{plan.name}</h3>
                {current ? <Pill tone="green">Din plan</Pill> : plan.highlighted ? <Pill tone="fjord">Mest valgt</Pill> : null}
              </div>
              <p className="mt-1 text-sm text-muted">{plan.tagline}</p>
              <div className="mt-4">
                {!plan.selfServe ? (
                  <>
                    <span className="text-3xl font-semibold">Pris etter avtale</span>
                    <p className="mt-1 text-xs text-muted">Fra {SELF_SERVE_MAX_UNITS + 1} enheter. Vi lager en pris som passer bedriften.</p>
                  </>
                ) : monthly === 0 ? (
                  <span className="text-3xl font-semibold">Gratis</span>
                ) : (
                  <>
                    <span className="text-3xl font-semibold tabular-nums">{formatMoney(monthly, "NOK")}</span>
                    <span className="text-sm text-muted"> / enhet / mnd</span>
                    <p className={clsx("mt-1 text-xs text-muted", tooMany && "invisible")}>
                      {formatMoney(total, "NOK")} {interval === "year" ? "per år" : "per måned"} for {Math.max(plan.minUnits, units)} enheter
                      {plan.minUnits > 1 ? ` (min. ${plan.minUnits})` : ""}
                    </p>
                  </>
                )}
              </div>
              <ul className="mt-5 flex-1 space-y-2 text-sm">
                {plan.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-fjord-500" /> {f}
                  </li>
                ))}
              </ul>
              {plan.selfServe ? (
                <Btn
                  variant={plan.highlighted && !big ? "primary" : "secondary"}
                  className="mt-6 w-full"
                  disabled={busy !== null || tooMany || hasAgreement || (current && subscription.units === units && subscription.interval === interval)}
                  onClick={() => choose(plan)}
                >
                  {busy === plan.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : tooMany ? (
                    `Gjelder 1–${SELF_SERVE_MAX_UNITS} enheter`
                  ) : current ? (
                    "Oppdater"
                  ) : (
                    `Velg ${plan.name}`
                  )}
                </Btn>
              ) : (
                <Btn variant={big ? "primary" : "secondary"} className="mt-6 w-full" disabled={requested || hasOffer || hasAgreement} onClick={() => setQuoteOpen(true)}>
                  {hasOffer ? "Se tilbudet over" : hasAgreement ? "Dere har avtale" : requested ? "Forespørsel sendt" : "Be om tilbud"}
                </Btn>
              )}
            </Panel>
          );
        })}
      </div>
      {error && <p className="mt-4 rounded-md bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {requested && (
        <p className="mt-4 rounded-md bg-fjord-50 p-3 text-sm text-fjord-800">
          Takk! Vi har fått forespørselen. Tilbudet dukker opp her når det er klart.
        </p>
      )}
      {quoteOpen && (
        <QuoteForm
          defaultUnits={units}
          onClose={() => setQuoteOpen(false)}
          onSent={() => {
            setQuoteOpen(false);
            setRequested(true);
          }}
        />
      )}
    </div>
  );
}
