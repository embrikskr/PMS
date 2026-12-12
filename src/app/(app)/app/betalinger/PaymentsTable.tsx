"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Copy, CreditCard, ExternalLink, FileText, Undo2 } from "lucide-react";
import { Btn, Panel, StatusPill, inputClass } from "@/components/payments/ui";
import { ProviderMark } from "@/components/payments/marks";
import { useAppT } from "@/components/app/AppI18n";
import { isoDate, minorMoney } from "@/components/payments/format";
import { paymentsText } from "@/i18n/messages/app/payments";
import { toMinor } from "@/lib/billing/money";
import { CANCELLATION_POLICIES, describePolicy, isPolicyId } from "@/lib/payments/policies";
import type { Payment } from "@/lib/payments/types";

type Filter = "all" | "open" | "paid" | "refunded";

export function PaymentsTable({ payments, invoiceByPayment }: { payments: Payment[]; invoiceByPayment: Record<string, string> }) {
  const { locale } = useAppT();
  const t = paymentsText[locale].table;
  const short = (iso: string) => isoDate(iso, locale);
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
    { id: "all", label: t.tabAll },
    { id: "open", label: t.tabOpen },
    { id: "paid", label: t.tabPaid },
    { id: "refunded", label: t.tabRefunded },
  ];

  return (
    <Panel>
      <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-fjord-400" />
          <h2 className="text-[15px] font-semibold">{t.title}</h2>
        </div>
        <div className="inline-flex rounded-xl bg-sand-100 p-1 ring-1 ring-sand-200">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition ${filter === tab.id ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-sand-200 bg-sand-50 text-left text-xs text-muted">
              <th className="px-5 py-2 font-medium">{t.guest}</th>
              <th className="px-3 py-2 font-medium">{t.stay}</th>
              <th className="px-3 py-2 font-medium">{t.payment}</th>
              <th className="px-3 py-2 font-medium">{t.status}</th>
              <th className="px-3 py-2 text-right font-medium">{t.amount}</th>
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
                    {short(p.stay.checkIn)} – {short(p.stay.checkOut)} · {t.nightsShort(p.stay.nights)}
                  </div>
                </td>
                <td className="px-3 py-3"><ProviderMark provider={p.provider} locale={locale} /></td>
                <td className="px-3 py-3"><StatusPill status={p.status} locale={locale} /></td>
                <td className="px-3 py-3 text-right tabular-nums">
                  <div className="font-medium">{minorMoney(p.amount, p.currency, locale)}</div>
                  {p.refundedAmount > 0 && <div className="text-xs text-muted">−{minorMoney(p.refundedAmount, p.currency, locale)}</div>}
                </td>
                <td className="px-5 py-3">
                  <div className="flex justify-end gap-1">
                    {(p.status === "requires_payment" || p.status === "pending") && (
                      <>
                        <Btn variant="ghost" className="!h-8 !px-2" title={t.copyLink} aria-label={t.copyLink} onClick={() => copyLink(p.id)}>
                          <Copy className="h-4 w-4" /> {copied === p.id ? t.copied : ""}
                        </Btn>
                        <Link href={`/betal/${p.id}`} target="_blank" className="inline-flex h-8 items-center rounded-xl px-2 text-muted hover:bg-sand-100" title={t.openPayPage} aria-label={t.openPayPage}>
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                      </>
                    )}
                    {invoiceByPayment[p.id] && (
                      <Link href={`/app/fakturaer/${invoiceByPayment[p.id]}`} className="inline-flex h-8 items-center rounded-xl px-2 text-muted hover:bg-sand-100" title={t.receipt} aria-label={t.receipt}>
                        <FileText className="h-4 w-4" />
                      </Link>
                    )}
                    {p.capturedAmount - p.refundedAmount > 0 && (
                      <Btn variant="ghost" className="!h-8 !px-2" title={t.refund} aria-label={t.refund} onClick={() => setRefunding(p)}>
                        <Undo2 className="h-4 w-4" />
                      </Btn>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-sm text-muted">{t.empty}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {refunding && <RefundDialog payment={refunding} onClose={() => setRefunding(null)} />}
    </Panel>
  );
}

type Preview = { policy: { id?: string; name: string; lines: string[] }; daysBefore: number; pct: number; policyAmount: number; nonRefundable: number; maxRefundable: number };

/** Refusjon: serveren regner ut beløpet etter avbestillingsregelen. Verten kan velge et annet beløp eksplisitt. */
function RefundDialog({ payment, onClose }: { payment: Payment; onClose: () => void }) {
  const router = useRouter();
  const { locale } = useAppT();
  const all = paymentsText[locale];
  const t = all.refund;
  const max = payment.capturedAmount - payment.refundedAmount;
  const [preview, setPreview] = useState<Preview | null>(null);
  const [mode, setMode] = useState<"policy" | "custom">("policy");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const money = (v: number) => minorMoney(v, payment.currency, locale, { decimals: true });
  // Regelen kommer med norsk navn og tekst fra serveren: kjente regler vises på dashbordspråket.
  const policyId = preview && isPolicyId(preview.policy.id) ? preview.policy.id : null;
  const policyName = policyId ? all.policyNames[policyId] : (preview?.policy.name ?? "");
  const policyLines = policyId ? describePolicy(CANCELLATION_POLICIES[policyId], locale) : (preview?.policy.lines ?? []);

  useEffect(() => {
    let alive = true;
    fetch(`/api/payments/${payment.id}/refund`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Preview | null) => {
        if (!alive) return;
        setPreview(d);
        if (d && d.policyAmount <= 0) setMode("custom");
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [payment.id]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    let body: Record<string, unknown>;
    if (mode === "policy") {
      body = { cancellation: true, reason: reason.trim() || undefined };
    } else {
      const minor = toMinor(Number(amount.replace(/\s/g, "").replace(",", ".")));
      if (!minor || minor <= 0 || minor > max) {
        setError(t.chooseAmount(money(max)));
        return;
      }
      body = { overrideAmount: minor, reason: reason.trim() || t.reasonRefund };
    }
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/payments/${payment.id}/refund`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError((locale === "nb" && data?.error) || t.failed);
    onClose();
    router.refresh();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h3 className="font-display text-lg font-semibold text-fjord-900">{t.title(payment.guest.name)}</h3>
        <p className="mt-1 text-sm text-muted">{t.intro}</p>
        {preview && (
          <div className="mt-4 rounded-xl bg-sand-50 p-3 text-sm ring-1 ring-sand-200">
            <p className="font-medium">{t.policy(policyName)}</p>
            <ul className="mt-1 space-y-0.5 text-xs text-muted">
              {policyLines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs">
              {preview.daysBefore > 0 ? t.daysToCheckIn(preview.daysBefore) : t.checkInPassed}: {t.ruleGives(preview.pct)} <b>{money(preview.policyAmount)}</b>.
              {preview.nonRefundable > 0 && t.damageFeeKept(money(preview.nonRefundable))}
            </p>
          </div>
        )}
        <div className="mt-4 space-y-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" name="mode" checked={mode === "policy"} disabled={!preview || preview.policyAmount <= 0} onChange={() => setMode("policy")} />
            {t.modePolicy}{preview ? ` (${money(preview.policyAmount)})` : ""}
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="mode" checked={mode === "custom"} onChange={() => setMode("custom")} />
            {t.modeCustom}
          </label>
        </div>
        {mode === "custom" && (
          <label className="mt-3 block text-sm font-medium">
            {t.amount(payment.currency)}
            <input className={`${inputClass} mt-1 tabular-nums`} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
            <span className="mt-1 block text-xs text-muted">{t.max(money(max))}</span>
          </label>
        )}
        <label className="mt-3 block text-sm font-medium">
          {t.reason}
          <input className={`${inputClass} mt-1`} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={mode === "policy" ? t.reasonCancellation : t.reasonRefund} />
        </label>
        {error && <p className="mt-3 rounded-xl bg-rose-50 p-2 text-sm text-rose-700">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Btn type="button" onClick={onClose}>{t.cancel}</Btn>
          <Btn type="submit" variant="danger" disabled={busy}>{busy ? t.working : t.submit}</Btn>
        </div>
      </form>
    </div>
  );
}
