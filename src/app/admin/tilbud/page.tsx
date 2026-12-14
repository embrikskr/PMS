import { redirect } from "next/navigation";
import { PageTitle, Panel, Pill } from "@/components/payments/ui";
import { requirePlatformAdmin } from "@/lib/billing/admin";
import { formatMoney } from "@/lib/billing/money";
import { offerTotal } from "@/lib/billing/offers";
import { planName } from "@/lib/billing/plans";
import { listLeads, type Lead } from "@/lib/leads/store";
import { reportError } from "@/lib/observability";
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

/** Northguest-admin: forespørsler fra bedrifter med flere enn 3 enheter, og tilbud med egen pris. */
export default async function OffersAdminPage({ searchParams }: { searchParams: Promise<{ org?: string; navn?: string; enheter?: string }> }) {
  try {
    await requirePlatformAdmin();
  } catch {
    redirect("/admin/logg-inn");
  }
  const sp = await searchParams;
  const store = getPaymentStore();
  const [requests, offers, leads] = await Promise.all([
    store.listQuoteRequests(),
    store.listOffers(),
    // Tilbudsforespørsler fra nettsiden (ingen konto ennå). Feiler oppslaget, vises resten uansett.
    listLeads({ kind: "tilbud" }).catch(async (err): Promise<Lead[]> => {
      await reportError(err, { area: "billing", step: "admin-leads" });
      return [];
    }),
  ]);

  return (
    <div>
      <PageTitle title="Tilbud og egne priser" />
      <p className="-mt-3 mb-6 text-sm text-muted">Proff og Byrå har pris etter avtale. Lag tilbudet her; kunden godtar det under Abonnement.{" "}
        <a href="/admin/kunder" className="font-medium text-fjord-700 hover:underline">Nye kunder og registreringslenker</a>
      </p>
      <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
        <div className="space-y-6">
          <Panel>
            <h2 className="px-5 pt-4 pb-2 text-[15px] font-semibold">Forespørsler fra kunder med konto</h2>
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
            <h2 className="px-5 pt-4 pb-1 text-[15px] font-semibold">Forespørsler fra nettsiden (ingen konto ennå)</h2>
            <p className="px-5 pb-2 text-xs text-muted">
              Sendt fra tilbudsskjemaet på nettsiden. Avsenderen har ikke konto, så tilbud kan først lages når de har registrert seg: svar på e-post.
            </p>
            <ul className="divide-y divide-sand-200">
              {leads.map((l) => (
                <li key={l.id} className="flex items-start justify-between gap-4 px-5 py-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium">
                      {l.name}
                      {l.company ? ` · ${l.company}` : ""}
                      {l.units ? ` · ${l.units} enheter` : ""}
                    </div>
                    <div className="text-muted">
                      <a href={`mailto:${l.email}`} className="hover:underline">{l.email}</a>
                      {l.phone ? ` · ${l.phone}` : ""}
                    </div>
                    {Object.keys(l.meta ?? {}).length > 0 && (
                      <p className="mt-1 text-xs text-muted">{Object.entries(l.meta).map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>
                    )}
                    {l.message && <p className="mt-1 whitespace-pre-line text-muted">{l.message}</p>}
                    <p className="mt-1 text-xs text-muted">{new Date(l.createdAt).toLocaleString("nb-NO")}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <Pill tone="neutral">Fra nettsiden</Pill>
                    {l.status !== "new" && <span className="text-xs text-muted">{l.status === "handled" ? "Behandlet" : "Merket som søppel"}</span>}
                  </div>
                </li>
              ))}
              {leads.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">Ingen forespørsler fra nettsiden.</li>}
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
