import { redirect } from "next/navigation";
import { PageTitle, Panel, Pill } from "@/components/payments/ui";
import { requirePlatformAdmin } from "@/lib/billing/admin";
import { formatMoney } from "@/lib/billing/money";
import { offerTotal } from "@/lib/billing/offers";
import { planName } from "@/lib/billing/plans";
import { paymentsPersisted } from "@/lib/payments/store";
import { DEMO_ORG_ID, getPaymentStore } from "@/lib/payments/store";
import { OfferForm } from "./OfferForm";
import { WithdrawButton } from "./WithdrawButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tilbud" };

const STATUS = {
  sent: { label: "Sendt", tone: "blue" },
  accepted: { label: "Godtatt", tone: "green" },
  withdrawn: { label: "Trukket", tone: "neutral" },
  expired: { label: "Utløpt", tone: "neutral" },
} as const;

/** Fjordly-admin: forespørsler fra bedrifter med flere enn 3 enheter, og tilbud med egen pris. */
export default async function OffersAdminPage({ searchParams }: { searchParams: Promise<{ org?: string; navn?: string; enheter?: string }> }) {
  try {
    await requirePlatformAdmin();
  } catch {
    redirect("/admin/logg-inn");
  }
  const sp = await searchParams;
  const store = getPaymentStore();
  const [requests, offers] = await Promise.all([store.listQuoteRequests(), store.listOffers()]);

  return (
    <div>
      <PageTitle title="Tilbud og egne priser" />
      <p className="-mt-3 mb-6 text-sm text-muted">Proff og Byrå har pris etter avtale. Lag tilbudet her; kunden godtar det under Abonnement.</p>
      <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
        <div className="space-y-6">
          <Panel>
            <h2 className="px-5 pt-4 pb-2 text-[15px] font-semibold">Forespørsler</h2>
            <ul className="divide-y divide-sand-200">
              {requests.map((r) => (
                <li key={r.id} className="flex items-start justify-between gap-4 px-5 py-3 text-sm">
                  <div>
                    <div className="font-medium">
                      {r.contactName} · {r.units} enheter
                    </div>
                    <div className="text-muted">
                      {r.email}
                      {r.phone ? ` · ${r.phone}` : ""}
                    </div>
                    {r.message && <p className="mt-1 text-muted">{r.message}</p>}
                    <p className="mt-1 text-xs text-muted">Org {r.organizationId.slice(0, 8)} · {new Date(r.createdAt).toLocaleString("nb-NO")}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <Pill tone={r.status === "new" ? "amber" : "neutral"}>{r.status === "new" ? "Ny" : r.status === "offered" ? "Tilbud sendt" : "Lukket"}</Pill>
                    {r.status === "new" && (
                      <a
                        href={`/admin/tilbud?org=${r.organizationId}&navn=${encodeURIComponent(r.contactName)}&enheter=${r.units}`}
                        className="text-xs font-medium text-fjord-700 hover:underline"
                      >
                        Lag tilbud
                      </a>
                    )}
                  </div>
                </li>
              ))}
              {requests.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">Ingen forespørsler.</li>}
            </ul>
          </Panel>
          <Panel>
            <h2 className="px-5 pt-4 pb-2 text-[15px] font-semibold">Tilbud</h2>
            <ul className="divide-y divide-sand-200">
              {offers.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                  <div>
                    <div className="font-medium">{o.customerName}</div>
                    <div className="text-muted">
                      {planName(o.plan)}, {o.units} enheter ·{" "}
                      {o.pricing === "per_unit" ? `${formatMoney(o.amount, "NOK")} per enhet` : "fast pris"} ·{" "}
                      {formatMoney(offerTotal(o), "NOK")}/{o.interval === "year" ? "år" : "mnd"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Pill tone={STATUS[o.status].tone}>{STATUS[o.status].label}</Pill>
                    {o.status === "sent" && <WithdrawButton id={o.id} />}
                  </div>
                </li>
              ))}
              {offers.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">Ingen tilbud ennå.</li>}
            </ul>
          </Panel>
        </div>
        <OfferForm
          defaults={{
            organizationId: sp.org ?? (paymentsPersisted() ? "" : DEMO_ORG_ID),
            customerName: sp.navn ?? "",
            units: sp.enheter ?? "10",
          }}
        />
      </div>
    </div>
  );
}
