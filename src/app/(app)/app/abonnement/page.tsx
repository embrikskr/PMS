import { isoDate } from "@/components/payments/format";
import { PageTitle } from "@/components/payments/ui";
import { getI18n } from "@/i18n/server";
import { billingText } from "@/i18n/messages/app/billing";
import { company } from "@/lib/company";
import { PLANS, planIsMissing, planName } from "@/lib/billing/plans";
import { getOpenOffer } from "@/lib/billing/offers";
import { subscriptionState } from "@/lib/billing/subscriptions";
import { getRepo } from "@/lib/data";
import { requireOrganizationIdForPage as requireOrganizationId } from "@/lib/payments/auth";
import { simulatedPaymentsAllowed } from "@/lib/payments/config";
import { getPaymentStore } from "@/lib/payments/store";
import { OfferCard } from "./OfferCard";
import { PlanPicker } from "./PlanPicker";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  return { title: billingText[(await getI18n()).locale].title };
}

export default async function SubscriptionPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const org = await requireOrganizationId();
  const { locale } = await getI18n();
  const t = billingText[locale];
  const day = (iso: string) => isoDate(iso, locale, { day: "numeric", month: "long", year: "numeric" });
  const store = getPaymentStore();
  const [sub, offer, requests, counted] = await Promise.all([store.getSubscription(org), getOpenOffer(org), store.listQuoteRequests(org), store.countUnits(org)]);
  // Antall enheter: fra databasen, ellers (demo) antall eiendommer i demodataene.
  const units = counted ?? (await (await getRepo()).listProperties().then((p) => p.length, () => 0));
  const accepted = sub.offerId ? await store.getOffer(sub.offerId) : null;
  const pendingRequest = requests.find((r) => r.status === "new") ?? null;
  const sp = await searchParams;
  const state = subscriptionState(sub);

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">
      <PageTitle title={t.title} translated />
      {(sp.session_id || sp.endret || sp.demo) && (
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          {sp.demo === "portal"
            ? t.notice.demoPortal
            : sp.session_id && state !== "active"
              ? t.notice.thanks
              : t.notice.updated}
        </div>
      )}
      {sp.avbrutt && <div className="mb-6 rounded-2xl border border-sand-200 bg-white p-4 text-sm">{t.notice.cancelled}</div>}

      {state === "none" && !offer && (
        <div className="mb-6 rounded-2xl border border-sol-200 bg-sol-50 p-4 text-sm text-sol-600" role="status">
          <p className="font-semibold">{t.state.noneTitle}</p>
          <p className="mt-1">
            {units > 3 ? t.state.noneBig(units) : t.state.noneSmall}
          </p>
        </div>
      )}
      {state === "past_due" && (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          <p className="font-semibold">{t.state.pastDueTitle}</p>
          <p className="mt-1">{t.state.pastDueText}</p>
        </div>
      )}
      {state === "ended" && (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          <p className="font-semibold">{t.state.endedTitle}</p>
          <p className="mt-1">{t.state.endedText}</p>
        </div>
      )}
      {state === "ending" && sub.currentPeriodEnd && (
        <div className="mb-6 rounded-2xl border border-sol-200 bg-sol-50 p-4 text-sm text-sol-600" role="status">
          {t.state.ending(day(sub.currentPeriodEnd))}
        </div>
      )}
      {state === "active" && (
        <div className="mb-6 rounded-2xl border border-sand-200 bg-white p-4 text-sm">
          {t.state.youHave} <b>{planIsMissing(sub.plan) ? t.noPlan : planName(sub.plan)}</b> {t.state.forUnits(sub.units)}
          {sub.currentPeriodEnd ? t.state.nextInvoice(day(sub.currentPeriodEnd)) : "."}
          {accepted ? t.state.agreedPrice : ""}
        </div>
      )}

      {offer && <OfferCard offer={offer} />}
      <PlanPicker plans={PLANS} subscription={sub} units={units} demo={simulatedPaymentsAllowed()} pendingRequest={pendingRequest !== null} hasAgreement={Boolean(accepted)} hasOffer={Boolean(offer)} />
      <p className="mt-6 text-xs text-muted">
        {t.footer(company.product)}
      </p>
    </div>
  );
}
