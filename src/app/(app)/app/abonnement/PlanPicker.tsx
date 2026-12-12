"use client";
import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import clsx from "clsx";
import { Btn, Panel, Pill } from "@/components/payments/ui";
import { formatMoney } from "@/lib/billing/money";
import { SELF_SERVE_MAX_UNITS, planIsMissing, planPrice, type Plan } from "@/lib/billing/plans";
import type { Subscription } from "@/lib/payments/types";
import { QuoteForm } from "./QuoteForm";

/** Start kjøpes her (antall = antall enheter i PMS-et). Proff og Byrå: be om tilbud. */
export function PlanPicker({
  plans,
  subscription,
  units,
  demo,
  pendingRequest,
  hasAgreement,
  hasOffer = false,
}: {
  hasOffer?: boolean;
  plans: Plan[];
  subscription: Subscription;
  /** Antall enheter i PMS-et. */
  units: number;
  demo: boolean;
  pendingRequest: boolean;
  hasAgreement: boolean;
}) {
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [requested, setRequested] = useState(pendingRequest);
  const billable = Math.max(1, units);
  const big = billable > SELF_SERVE_MAX_UNITS;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Det finnes ingen prøveperiode: «trialing» teller bare når Stripe faktisk har et abonnement.
  const live = !planIsMissing(subscription.plan) && (subscription.status === "active" || subscription.status === "past_due" || (subscription.status === "trialing" && Boolean(subscription.stripeSubscriptionId)));

  async function post(url: string, body?: unknown) {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok || !data?.url) {
      setError(data?.error ?? "Noe gikk galt. Prøv igjen.");
      setBusy(null);
      return;
    }
    window.location.href = data.url;
  }

  async function choose(plan: Plan) {
    setBusy(plan.id);
    setError(null);
    await post("/api/billing/checkout", { plan: plan.id, units: billable });
  }

  async function portal() {
    setBusy("portal");
    setError(null);
    await post("/api/billing/portal");
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-4 text-sm">
        <span>
          Enheter hos dere: <b className="tabular-nums">{units}</b>
        </span>
        {(subscription.stripeCustomerId || demo) && (
          <Btn onClick={portal} disabled={busy !== null} className="ml-auto">
            Kort, kvitteringer og oppsigelse
          </Btn>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => {
          const current = live && subscription.plan === plan.id;
          const total = planPrice(plan, billable, "month");
          return (
            <Panel key={plan.id} className={clsx("flex flex-col p-6", current && "ring-2 ring-fjord-500")}>
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-semibold text-fjord-900">{plan.name}</h3>
                {current ? <Pill tone="green">Din plan</Pill> : null}
              </div>
              <p className="mt-1 text-sm text-muted">{plan.tagline}</p>
              <div className="mt-4 min-h-[72px]">
                {!plan.selfServe ? (
                  <span className="text-2xl font-semibold">Pris etter avtale</span>
                ) : (
                  <>
                    <span className="text-3xl font-semibold tabular-nums">{formatMoney(plan.pricePerUnitMonthly, "NOK")}</span>
                    <span className="text-sm text-muted"> per enhet per måned</span>
                    {!big && (
                      <p className="mt-1 text-xs text-muted">
                        {formatMoney(total, "NOK")} per måned for {billable} {billable === 1 ? "enhet" : "enheter"}, ekskl. mva
                      </p>
                    )}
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
                  variant={!big && !current ? "primary" : "secondary"}
                  className="mt-6 w-full"
                  disabled={busy !== null || big || hasAgreement || (current && subscription.units === billable)}
                  onClick={() => choose(plan)}
                >
                  {busy === plan.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : big ? (
                    `Gjelder 1–${SELF_SERVE_MAX_UNITS} enheter`
                  ) : current ? (
                    subscription.units === billable ? "Aktiv" : `Oppdater til ${billable} enheter`
                  ) : (
                    `Velg ${plan.name}`
                  )}
                </Btn>
              ) : (
                <Btn variant={big && !current ? "primary" : "secondary"} className="mt-6 w-full" disabled={requested || hasOffer || hasAgreement} onClick={() => setQuoteOpen(true)}>
                  {hasOffer ? "Se tilbudet over" : hasAgreement ? "Dere har avtale" : requested ? "Forespørsel sendt" : "Be om tilbud"}
                </Btn>
              )}
            </Panel>
          );
        })}
      </div>
      {error && <p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {requested && !hasOffer && !hasAgreement && (
        <p className="mt-4 rounded-xl bg-fjord-50 p-3 text-sm text-fjord-800">Vi har fått forespørselen. Tilbudet dukker opp her når det er klart.</p>
      )}
      {quoteOpen && (
        <QuoteForm
          defaultUnits={billable}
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
