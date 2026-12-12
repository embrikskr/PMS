"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Btn, Field, Panel, inputClass } from "@/components/payments/ui";
import { formatMoney, toMinor } from "@/lib/billing/money";

export function OfferForm({ defaults }: { defaults: { organizationId: string; customerName: string; units: string } }) {
  const router = useRouter();
  const [f, setF] = useState({
    organizationId: defaults.organizationId,
    customerName: defaults.customerName,
    plan: "business",
    pricing: "per_unit",
    amount: "119",
    interval: "month",
    units: defaults.units,
    fee: "",
    trialDays: "0",
    validUntil: "",
    note: "",
  });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const amountMinor = toMinor(Number(f.amount.replace(",", ".")) || 0);
  const units = Number(f.units) || 0;
  const total = f.pricing === "per_unit" ? amountMinor * units : amountMinor;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/admin/offers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationId: f.organizationId.trim(),
        customerName: f.customerName,
        plan: f.plan,
        pricing: f.pricing,
        amount: amountMinor,
        interval: f.interval,
        units,
        directBookingFeeBps: f.fee === "" ? null : Math.round(Number(f.fee.replace(",", ".")) * 100),
        trialDays: Number(f.trialDays) || 0,
        validUntil: f.validUntil || null,
        note: f.note,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setMsg({ ok: false, text: data.error ?? "Feil" });
    setMsg({ ok: true, text: "Tilbudet er sendt. Kunden ser det under Abonnement." });
    router.refresh();
  }

  return (
    <Panel className="h-fit p-5">
      <h2 className="text-[15px] font-semibold">Nytt tilbud</h2>
      <form onSubmit={submit} className="mt-4 grid grid-cols-2 gap-3">
        <div className="col-span-2"><Field label="Organisasjons-id"><input required className={inputClass} value={f.organizationId} onChange={set("organizationId")} /></Field></div>
        <div className="col-span-2"><Field label="Kundenavn"><input required className={inputClass} value={f.customerName} onChange={set("customerName")} /></Field></div>
        <Field label="Plan">
          <select className={inputClass} value={f.plan} onChange={set("plan")}>
            <option value="business">Bedrift</option>
            <option value="pro">Pro</option>
          </select>
        </Field>
        <Field label="Prismodell">
          <select className={inputClass} value={f.pricing} onChange={set("pricing")}>
            <option value="per_unit">Per enhet</option>
            <option value="flat">Fast beløp</option>
          </select>
        </Field>
        <Field label={f.pricing === "per_unit" ? "Kr per enhet" : "Kr totalt"}><input required inputMode="decimal" className={inputClass} value={f.amount} onChange={set("amount")} /></Field>
        <Field label="Periode">
          <select className={inputClass} value={f.interval} onChange={set("interval")}>
            <option value="month">Per måned</option>
            <option value="year">Per år</option>
          </select>
        </Field>
        <Field label="Enheter"><input required inputMode="numeric" className={inputClass} value={f.units} onChange={set("units")} /></Field>
        <Field label="Gebyr direktebooking %" hint="Tom = planens"><input inputMode="decimal" className={inputClass} value={f.fee} onChange={set("fee")} /></Field>
        <Field label="Gratis dager"><input inputMode="numeric" className={inputClass} value={f.trialDays} onChange={set("trialDays")} /></Field>
        <Field label="Gyldig til"><input type="date" className={inputClass} value={f.validUntil} onChange={set("validUntil")} /></Field>
        <div className="col-span-2">
          <Field label="Melding til kunden"><textarea rows={3} className={inputClass} value={f.note} onChange={set("note")} /></Field>
        </div>
        <div className="col-span-2 rounded-xl bg-sand-50 p-3 text-sm">
          Kunden betaler <span className="font-semibold tabular-nums">{formatMoney(total, "NOK")}</span> per {f.interval === "year" ? "år" : "måned"} ekskl. mva.
        </div>
        {msg && <p className={`col-span-2 rounded-xl p-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{msg.text}</p>}
        <div className="col-span-2 flex justify-end">
          <Btn type="submit" variant="primary" disabled={busy}>{busy ? "Sender…" : "Send tilbud"}</Btn>
        </div>
      </form>
    </Panel>
  );
}
