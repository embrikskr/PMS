"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Copy, CreditCard, ExternalLink, FileText, Undo2 } from "lucide-react";
import { Btn, Panel, StatusPill, inputClass } from "@/components/payments/ui";
import { ProviderMark } from "@/components/payments/marks";
import { formatMoney, toMinor } from "@/lib/billing/money";
import type { Payment } from "@/lib/payments/types";

type Filter = "all" | "open" | "paid" | "refunded";

function short(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("nb-NO", { day: "numeric", month: "short" });
}

export function PaymentsTable({ payments, invoiceByPayment }: { payments: Payment[]; invoiceByPayment: Record<string, string> }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [refunding, setRefunding] = useState<Payment | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      payments.filter((p) => {
        if (filter === "open") return p.status === "requires_payment" || p.status === "pending" || p.status === "authorized";
        if (filter === "paid") return p.status === "paid";
        if (filter === "refunded") return p.status === "refunded" || p.status === "partially_refunded";
        return true;
      }),
    [payments, filter],
  );

  async function copyLink(id: string) {
    await navigator.clipboard.writeText(`${window.location.origin}/betal/${id}`);
    setCopied(id);
    setTimeout(() => setCopied(null), 1500);
  }

  const tabs: { id: Filter; label: string }[] = [
    { id: "all", label: "Alle" },
    { id: "open", label: "Åpne" },
    { id: "paid", label: "Betalt" },
    { id: "refunded", label: "Refundert" },
  ];

  return (
    <Panel>
      <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-fjord-400" />
          <h2 className="text-[15px] font-semibold">Gjestebetalinger</h2>
        </div>
        <div className="inline-flex rounded-xl bg-sand-100 p-1 ring-1 ring-sand-200">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setFilter(t.id)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition ${filter === t.id ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-sand-200 bg-sand-50 text-left text-xs text-muted">
              <th className="px-5 py-2 font-medium">Gjest</th>
              <th className="px-3 py-2 font-medium">Opphold</th>
              <th className="px-3 py-2 font-medium">Betaling</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 text-right font-medium">Beløp</th>
              <th className="px-5 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-200">
            {rows.map((p) => (
              <tr key={p.id} className="hover:bg-sand-50/60">
                <td className="px-5 py-3">
                  <div className="font-medium text-ink">{p.guest.name}</div>
                  <div className="text-xs text-muted">{p.guest.email}</div>
                </td>
                <td className="px-3 py-3">
                  <div>{p.stay.propertyName}</div>
                  <div className="text-xs text-muted">
                    {short(p.stay.checkIn)} – {short(p.stay.checkOut)} · {p.stay.nights} n
                  </div>
                </td>
                <td className="px-3 py-3"><ProviderMark provider={p.provider} /></td>
                <td className="px-3 py-3"><StatusPill status={p.status} /></td>
                <td className="px-3 py-3 text-right tabular-nums">
                  <div className="font-medium">{formatMoney(p.amount, p.currency)}</div>
                  {p.refundedAmount > 0 && <div className="text-xs text-muted">−{formatMoney(p.refundedAmount, p.currency)}</div>}
                </td>
                <td className="px-5 py-3">
                  <div className="flex justify-end gap-1">
                    {(p.status === "requires_payment" || p.status === "pending") && (
                      <>
                        <Btn variant="ghost" className="!h-8 !px-2" title="Kopier betalingslenke" onClick={() => copyLink(p.id)}>
                          <Copy className="h-4 w-4" /> {copied === p.id ? "Kopiert" : ""}
                        </Btn>
                        <Link href={`/betal/${p.id}`} target="_blank" className="inline-flex h-8 items-center rounded-xl px-2 text-muted hover:bg-sand-100" title="Åpne betalingssiden">
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                      </>
                    )}
                    {invoiceByPayment[p.id] && (
                      <Link href={`/app/fakturaer/${invoiceByPayment[p.id]}`} className="inline-flex h-8 items-center rounded-xl px-2 text-muted hover:bg-sand-100" title="Kvittering">
                        <FileText className="h-4 w-4" />
                      </Link>
                    )}
                    {p.capturedAmount - p.refundedAmount > 0 && (
                      <Btn variant="ghost" className="!h-8 !px-2" title="Refunder" onClick={() => setRefunding(p)}>
                        <Undo2 className="h-4 w-4" />
                      </Btn>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-sm text-muted">Ingen betalinger her ennå.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {refunding && <RefundDialog payment={refunding} onClose={() => setRefunding(null)} />}
    </Panel>
  );
}

function RefundDialog({ payment, onClose }: { payment: Payment; onClose: () => void }) {
  const router = useRouter();
  const max = payment.capturedAmount - payment.refundedAmount;
  const [amount, setAmount] = useState((max / 100).toFixed(2).replace(".", ","));
  const [reason, setReason] = useState("Avbestilling");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const minor = toMinor(Number(amount.replace(/\s/g, "").replace(",", ".")));
    if (!minor || minor <= 0 || minor > max) {
      setError(`Velg et beløp mellom 0 og ${formatMoney(max, payment.currency, { decimals: true })}`);
      return;
    }
    setBusy(true);
    const res = await fetch(`/api/payments/${payment.id}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: minor, reason }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Refusjonen feilet");
    onClose();
    router.refresh();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h3 className="font-display text-lg font-semibold text-fjord-900">Refunder {payment.guest.name}</h3>
        <p className="mt-1 text-sm text-muted">
          Pengene sendes tilbake til {payment.provider === "vipps" ? "Vipps MobilePay" : payment.provider === "swish" ? "Swish" : "kortet"}. Det lages en kreditnota med riktig mva automatisk.
        </p>
        <label className="mt-4 block text-sm font-medium">
          Beløp ({payment.currency})
          <input className={`${inputClass} mt-1 tabular-nums`} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
          <span className="mt-1 block text-xs text-muted">Maks {formatMoney(max, payment.currency, { decimals: true })}</span>
        </label>
        <label className="mt-3 block text-sm font-medium">
          Årsak
          <input className={`${inputClass} mt-1`} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        {error && <p className="mt-3 rounded-xl bg-rose-50 p-2 text-sm text-rose-700">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Btn type="button" onClick={onClose}>Avbryt</Btn>
          <Btn type="submit" variant="danger" disabled={busy}>{busy ? "Refunderer…" : "Refunder"}</Btn>
        </div>
      </form>
    </div>
  );
}
