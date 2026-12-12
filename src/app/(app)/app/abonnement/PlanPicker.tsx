"use client";
import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import clsx from "clsx";
import { Btn, Panel, Pill } from "@/components/payments/ui";
import { useAppT } from "@/components/app/AppI18n";
import { nokPrice } from "@/components/payments/format";
import { billingText } from "@/i18n/messages/app/billing";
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
  const { locale } = useAppT();
  const all = billingText[locale];
  const t = all.picker;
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
      setError((locale === "nb" && data?.error) || t.error);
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
          {t.unitsHere} <b className="tabular-nums">{units}</b>
        </span>
        {(subscription.stripeCustomerId || demo) && (
          <Btn onClick={portal} disabled={busy !== null} className="ml-auto">
            {t.portal}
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
                {current ? <Pill tone="green">{t.yourPlan}</Pill> : null}
              </div>
              <p className="mt-1 text-sm text-muted">{all.plans[plan.id].tagline}</p>
              <div className="mt-4 min-h-[72px]">
                {!plan.selfServe ? (
                  <span className="text-2xl font-semibold">{t.priceOnRequest}</span>
                ) : (
                  <>
                    <span className="text-3xl font-semibold tabular-nums">{nokPrice(plan.pricePerUnitMonthly, locale)}</span>
                    <span className="text-sm text-muted"> {t.perUnitMonth}</span>
                    {!big && (
                      <p className="mt-1 text-xs text-muted">
                        {t.totalLine(nokPrice(total, locale), billable)}
                      </p>
                    )}
                  </>
                )}
              </div>
              <ul className="mt-5 flex-1 space-y-2 text-sm">
                {all.plans[plan.id].features.map((f) => (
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
                    t.appliesTo(SELF_SERVE_MAX_UNITS)
                  ) : current ? (
                    subscription.units === billable ? t.active : t.updateTo(billable)
                  ) : (
                    t.choose(plan.name)
                  )}
                </Btn>
              ) : (
                <Btn variant={big && !current ? "primary" : "secondary"} className="mt-6 w-full" disabled={requested || hasOffer || hasAgreement} onClick={() => setQuoteOpen(true)}>
                  {hasOffer ? t.seeOffer : hasAgreement ? t.haveAgreement : requested ? t.requestSent : t.requestQuote}
                </Btn>
              )}
            </Panel>
          );
        })}
      </div>
      {error && <p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {requested && !hasOffer && !hasAgreement && (
        <p className="mt-4 rounded-xl bg-fjord-50 p-3 text-sm text-fjord-800">{t.requestReceived}</p>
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
