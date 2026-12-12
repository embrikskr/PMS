import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { formatMoney } from "@/lib/billing/money";
import { formatRate } from "@/lib/billing/tax";
import { requireOrganizationIdForPage as requireOrganizationId } from "@/lib/payments/auth";
import { getPaymentStore } from "@/lib/payments/store";
import { PrintButton } from "./PrintButton";

export const dynamic = "force-dynamic";

const TITLE = { invoice: "Faktura", receipt: "Kvittering", credit_note: "Kreditnota" } as const;

function d(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("nb-NO", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const org = await requireOrganizationId();
  const { id } = await params;
  const store = getPaymentStore();
  const inv = await store.getInvoice(id);
  if (!inv || inv.organizationId !== org) notFound();
  const original = inv.creditsInvoiceId ? await store.getInvoice(inv.creditsInvoiceId) : null;
  const m = (v: number) => formatMoney(v, inv.currency, { decimals: true });

  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-8 print:p-0">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link href="/app/betalinger" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Betalinger
        </Link>
        <PrintButton />
      </div>
      <article className="rounded-2xl border border-sand-200 bg-white p-8 text-sm print:border-0 print:p-0">
        <header className="flex items-start justify-between gap-6">
          <div>
            <h1 className="font-display text-3xl font-semibold text-fjord-900">{TITLE[inv.kind]}</h1>
            <p className="mt-1 text-muted">Nr. {inv.number}</p>
            {original && <p className="text-muted">Krediterer {TITLE[original.kind].toLowerCase()} {original.number}</p>}
          </div>
          <div className="text-right">
            <p className="font-semibold">{inv.seller.name}</p>
            {inv.seller.orgNumber && (
              <p className="text-muted">
                Org.nr. {inv.seller.orgNumber}
                {inv.seller.vatRegistered ? " MVA" : ""}
              </p>
            )}
            {inv.seller.address && <p className="text-muted">{inv.seller.address}</p>}
            {inv.seller.email && <p className="text-muted">{inv.seller.email}</p>}
          </div>
        </header>

        <section className="mt-8 grid grid-cols-2 gap-6">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">Kunde</p>
            <p className="mt-1 font-medium">{inv.buyer.name}</p>
            {inv.buyer.email && <p className="text-muted">{inv.buyer.email}</p>}
            {inv.buyer.address && <p className="text-muted">{inv.buyer.address}</p>}
          </div>
          <dl className="grid grid-cols-2 gap-y-1 text-right">
            <dt className="text-muted">Dato</dt>
            <dd>{d(inv.issueDate)}</dd>
            {inv.dueDate && (
              <>
                <dt className="text-muted">Forfall</dt>
                <dd>{d(inv.dueDate)}</dd>
              </>
            )}
            <dt className="text-muted">Valuta</dt>
            <dd>{inv.currency}</dd>
          </dl>
        </section>

        {inv.note && <p className="mt-6 text-muted">{inv.note}</p>}

        <table className="mt-6 w-full">
          <thead>
            <tr className="border-b border-sand-300 text-left text-xs text-muted">
              <th className="py-2 font-medium">Beskrivelse</th>
              <th className="py-2 text-right font-medium">Antall</th>
              <th className="py-2 text-right font-medium">Pris ekskl. mva</th>
              <th className="py-2 text-right font-medium">{inv.vatLabel}</th>
              <th className="py-2 text-right font-medium">Beløp</th>
            </tr>
          </thead>
          <tbody>
            {inv.lines.map((l, i) => (
              <tr key={i} className="border-b border-sand-200">
                <td className="py-2">{l.description}</td>
                <td className="py-2 text-right tabular-nums">{l.quantity}</td>
                <td className="py-2 text-right tabular-nums">{m(l.unitNet)}</td>
                <td className="py-2 text-right tabular-nums">{formatRate(l.vatRate)}</td>
                <td className="py-2 text-right tabular-nums">{m(l.gross)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 ml-auto w-full max-w-xs space-y-1">
          <div className="flex justify-between"><span className="text-muted">Sum ekskl. mva</span><span className="tabular-nums">{m(inv.netTotal)}</span></div>
          {inv.vatByRate.filter((r) => r.vat !== 0).map((r) => (
            <div key={r.rate} className="flex justify-between">
              <span className="text-muted">{inv.vatLabel} {formatRate(r.rate)} av {m(r.net)}</span>
              <span className="tabular-nums">{m(r.vat)}</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-sand-300 pt-2 text-base font-semibold">
            <span>Totalt</span>
            <span className="tabular-nums">{m(inv.grossTotal)}</span>
          </div>
          {inv.kind === "receipt" && (
            <div className="flex justify-between text-emerald-700"><span>Betalt</span><span className="tabular-nums">{m(inv.paidAmount)}</span></div>
          )}
        </div>

        {!inv.seller.vatRegistered && <p className="mt-6 text-xs text-muted">Selger er ikke registrert i Merverdiavgiftsregisteret.</p>}
        {inv.kind === "invoice" && inv.seller.bankAccount && (
          <p className="mt-6 rounded-xl bg-sand-50 p-3">Betal til konto {inv.seller.bankAccount}, merk betalingen med {inv.number}.</p>
        )}
        <footer className="mt-10 flex items-center justify-between border-t border-sand-200 pt-4 text-xs text-muted">
          <span>Laget med</span>
          <Logo className="scale-75" />
        </footer>
      </article>
    </div>
  );
}
