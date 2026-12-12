import { PageTitle } from "@/components/payments/ui";
import { company } from "@/lib/company";
import { PLANS, planName } from "@/lib/billing/plans";
import { getOpenOffer } from "@/lib/billing/offers";
import { subscriptionState } from "@/lib/billing/subscriptions";
import { getRepo } from "@/lib/data";
import { requireOrganizationIdForPage as requireOrganizationId } from "@/lib/payments/auth";
import { isDemoMode } from "@/lib/payments/config";
import { getPaymentStore } from "@/lib/payments/store";
import { OfferCard } from "./OfferCard";
import { PlanPicker } from "./PlanPicker";

export const dynamic = "force-dynamic";
export const metadata = { title: "Abonnement" };

function day(iso: string) {
  return new Date(iso).toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric" });
}

export default async function SubscriptionPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const org = await requireOrganizationId();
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
      <PageTitle title="Abonnement" />
      {(sp.session_id || sp.endret || sp.demo) && (
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          {sp.demo === "portal"
            ? "Demomodus: kundeportalen åpnes når Stripe er koblet til."
            : sp.session_id && state !== "active"
              ? "Takk! Betalingen er mottatt. Abonnementet aktiveres i løpet av noen sekunder: last siden på nytt."
              : "Abonnementet er oppdatert."}
        </div>
      )}
      {sp.avbrutt && <div className="mb-6 rounded-2xl border border-sand-200 bg-white p-4 text-sm">Kjøpet ble avbrutt. Ingenting er belastet.</div>}

      {state === "none" && !offer && (
        <div className="mb-6 rounded-2xl border border-sol-200 bg-sol-50 p-4 text-sm text-sol-600" role="status">
          <p className="font-semibold">Dere har ikke et aktivt abonnement.</p>
          <p className="mt-1">
            {units > 3
              ? `Med ${units} enheter får dere pris etter avtale. Be om tilbud under.`
              : "Velg Start under for å ta i bruk tjenesten. Har dere flere enn 3 enheter, ber dere om tilbud."}
          </p>
        </div>
      )}
      {state === "past_due" && (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          <p className="font-semibold">Siste betaling for abonnementet feilet.</p>
          <p className="mt-1">Oppdater kortet under «Kort, kvitteringer og oppsigelse» for å holde abonnementet i gang.</p>
        </div>
      )}
      {state === "ended" && (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          <p className="font-semibold">Abonnementet er avsluttet.</p>
          <p className="mt-1">Velg en plan under for å starte igjen.</p>
        </div>
      )}
      {state === "ending" && sub.currentPeriodEnd && (
        <div className="mb-6 rounded-2xl border border-sol-200 bg-sol-50 p-4 text-sm text-sol-600" role="status">
          Abonnementet er sagt opp og avsluttes {day(sub.currentPeriodEnd)}. Du kan angre under «Kort, kvitteringer og oppsigelse».
        </div>
      )}
      {state === "active" && (
        <div className="mb-6 rounded-2xl border border-sand-200 bg-white p-4 text-sm">
          Dere har <b>{planName(sub.plan)}</b> for {sub.units} {sub.units === 1 ? "enhet" : "enheter"}
          {sub.currentPeriodEnd ? `. Neste faktura ${day(sub.currentPeriodEnd)}.` : "."}
          {accepted ? " Prisen følger avtalen deres. Ta kontakt for å endre den." : ""}
        </div>
      )}

      {offer && <OfferCard offer={offer} />}
      <PlanPicker plans={PLANS} subscription={sub} units={units} demo={isDemoMode()} pendingRequest={pendingRequest !== null} hasAgreement={Boolean(accepted)} hasOffer={Boolean(offer)} />
      <p className="mt-6 text-xs text-muted">
        Alle priser er ekskl. mva. Kortgebyret til Stripe kommer i tillegg til gebyret på direktebookinger. Faktura og kvittering for abonnementet sendes på e-post fra Stripe på vegne av {company.product}.
      </p>
    </div>
  );
}
