import { PageTitle } from "@/components/payments/ui";
import { PLANS, SELF_SERVE_MAX_UNITS, TRIAL_DAYS } from "@/lib/billing/plans";
import { getOpenOffer } from "@/lib/billing/offers";
import { requireOrganizationIdForPage as requireOrganizationId } from "@/lib/payments/auth";
import { isDemoMode } from "@/lib/payments/config";
import { getPaymentStore } from "@/lib/payments/store";
import { OfferCard } from "./OfferCard";
import { PlanPicker } from "./PlanPicker";

export const dynamic = "force-dynamic";
export const metadata = { title: "Abonnement" };

export default async function SubscriptionPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const org = await requireOrganizationId();
  const store = getPaymentStore();
  const [sub, offer, requests] = await Promise.all([
    store.getSubscription(org),
    getOpenOffer(org),
    store.listQuoteRequests(org),
  ]);
  const accepted = sub.offerId ? await store.getOffer(sub.offerId) : null;
  const pendingRequest = requests.find((r) => r.status === "new") ?? null;
  const sp = await searchParams;
  const daysLeft = sub.trialEndsAt ? Math.max(0, Math.ceil((Date.parse(sub.trialEndsAt) - Date.now()) / 864e5)) : null;

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">
      <PageTitle
        title="Abonnement"
        subtitle={`Fast pris for 1–${SELF_SERVE_MAX_UNITS} enheter. Har dere flere, lager vi en pris som passer bedriften.`}
      />
      {(sp.session_id || sp.endret || sp.demo) && (
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          {sp.demo === "portal" ? "Demomodus: kundeportalen åpnes når Stripe-nøkler er satt." : "Abonnementet er oppdatert."}
        </div>
      )}
      {sub.status === "trialing" && daysLeft !== null && !offer && (
        <div className="mb-6 rounded-2xl border border-fjord-200 bg-fjord-50 p-4 text-sm text-fjord-800">
          {TRIAL_DAYS > 0 ? `Du prøver Pro gratis i ${TRIAL_DAYS} dager. ${daysLeft} dager igjen.` : "Velg en pakke under for å ta Fjordly i bruk."}
        </div>
      )}
      {sub.status === "past_due" && (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          Siste betaling feilet. Oppdater kortet i kundeportalen for å unngå at kanalsynken stopper.
        </div>
      )}
      {offer && <OfferCard offer={offer} />}
      {accepted && !offer && (
        <div className="mb-6 rounded-2xl border border-sand-200 bg-white p-4 text-sm">
          Dere har avtalepris på {PLANS.find((p) => p.id === accepted.plan)?.name}, {accepted.units} enheter. Ta kontakt for å endre avtalen.
        </div>
      )}
      <PlanPicker plans={PLANS} subscription={sub} demo={isDemoMode()} pendingRequest={pendingRequest !== null} hasAgreement={Boolean(accepted)} hasOffer={Boolean(offer)} />
      <p className="mt-6 text-xs text-muted">Alle priser er oppgitt ekskl. mva. Faktura og kvittering sendes på e-post fra Stripe.</p>
    </div>
  );
}
