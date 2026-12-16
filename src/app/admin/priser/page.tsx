import Link from "next/link";
import { PageTitle, Panel } from "@/components/payments/ui";
import { formatMoney } from "@/lib/billing/money";
import { PLANS } from "@/lib/billing/plans";
import { startPrice } from "@/lib/marketing/prices";
import { getPaymentStore } from "@/lib/payments/store";
import { offerTotal } from "@/lib/billing/offers";
import { requireAdminPage } from "../guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Priser og planer" };

const LANG: Record<string, string> = { nb: "Norge", sv: "Sverige", da: "Danmark", fi: "Finland", en: "Engelsk side" };

/** Prisene slik de er nå: planene, Start-prisen per land og egne priser fra tilbud. */
export default async function PricesPage() {
  await requireAdminPage();
  const offers = (await getPaymentStore().listOffers().catch(() => [])).filter((o) => o.status === "accepted" || o.status === "sent");

  return (
    <div>
      <PageTitle title="Priser og planer" />
      <div className="grid gap-6 lg:grid-cols-3">
        {PLANS.map((p) => (
          <Panel key={p.id} className="p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-semibold">{p.name}</h2>
              <span className="text-xs text-muted">{p.maxUnits ? `${p.minUnits}–${p.maxUnits}` : `${p.minUnits}+`} enheter</span>
            </div>
            <div className="mt-3 text-2xl font-semibold tabular-nums">
              {p.selfServe ? (
                <>
                  {formatMoney(p.pricePerUnitMonthly, "NOK")} <span className="text-sm font-normal text-muted">per enhet / mnd</span>
                </>
              ) : (
                <span className="text-base font-medium">Pris etter avtale</span>
              )}
            </div>
            <dl className="mt-4 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Gebyr direktebooking</dt>
                <dd>{(p.directBookingFeeBps / 100).toLocaleString("nb-NO")} %</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Kjøpes selv</dt>
                <dd>{p.selfServe ? "Ja" : "Nei, via tilbud"}</dd>
              </div>
            </dl>
          </Panel>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel>
          <h2 className="px-5 pt-4 pb-2 text-[15px] font-semibold">Start-prisen på nettsiden</h2>
          <ul className="divide-y divide-sand-200 text-sm">
            {Object.entries(startPrice).map(([lang, pr]) => (
              <li key={lang} className="flex justify-between px-5 py-2.5">
                <span>{LANG[lang] ?? lang}</span>
                <span className="tabular-nums">
                  {pr.text} <span className="text-muted">({pr.currency})</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="px-5 py-3 text-xs text-muted">Abonnementet trekkes foreløpig i NOK. Alle priser er uten mva.</p>
        </Panel>
        <Panel>
          <div className="flex items-center justify-between px-5 pt-4 pb-2">
            <h2 className="text-[15px] font-semibold">Egne priser (tilbud)</h2>
            <Link href="/admin/tilbud" className="text-xs font-medium text-fjord-700 hover:underline">Lag tilbud</Link>
          </div>
          <ul className="divide-y divide-sand-200 text-sm">
            {offers.map((o) => (
              <li key={o.id} className="flex justify-between gap-3 px-5 py-2.5">
                <span className="truncate">{o.customerName}</span>
                <span className="shrink-0 tabular-nums text-muted">
                  {formatMoney(o.pricing === "per_unit" ? o.amount : offerTotal(o), "NOK")}
                  {o.pricing === "per_unit" ? " per enhet" : ""} / {o.interval === "year" ? "år" : "mnd"} · {o.status === "accepted" ? "godtatt" : "sendt"}
                </span>
              </li>
            ))}
            {offers.length === 0 && <li className="px-5 py-6 text-muted">Ingen tilbud ennå.</li>}
          </ul>
        </Panel>
      </div>
      <p className="mt-6 text-sm text-muted">
        Prisene står i koden fordi de også brukes i vilkårene, prissiden og hjelpeartiklene på fem språk. Vil du endre en pris, si fra, så endres alt samtidig.
      </p>
    </div>
  );
}
