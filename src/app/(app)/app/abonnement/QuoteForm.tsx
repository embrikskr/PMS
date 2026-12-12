"use client";
import { useState } from "react";
import { Btn, Field, inputClass } from "@/components/payments/ui";

export function QuoteForm({ defaultUnits, onClose, onSent }: { defaultUnits: number; onClose: () => void; onSent: () => void }) {
  const [form, setForm] = useState({ units: String(Math.max(4, defaultUnits)), contactName: "", email: "", phone: "", message: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/billing/quote-request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, units: Number(form.units) }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Kunne ikke sende");
    onSent();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <h3 className="font-display text-lg font-semibold text-fjord-900">Be om tilbud</h3>
        <p className="mt-1 text-sm text-muted">Fortell litt om dere, så lager vi en pris som passer. Dere hører fra oss innen én arbeidsdag.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Field label="Antall enheter"><input required inputMode="numeric" className={inputClass} value={form.units} onChange={set("units")} /></Field>
          <Field label="Navn"><input required className={inputClass} value={form.contactName} onChange={set("contactName")} /></Field>
          <Field label="E-post"><input required type="email" className={inputClass} value={form.email} onChange={set("email")} /></Field>
          <Field label="Telefon"><input className={inputClass} value={form.phone} onChange={set("phone")} /></Field>
          <div className="col-span-2">
            <Field label="Hva trenger dere?">
              <textarea rows={3} className={inputClass} value={form.message} onChange={set("message")} placeholder="Kanaler dere bruker, antall eiere, behov for integrasjoner …" />
            </Field>
          </div>
        </div>
        {error && <p className="mt-3 rounded-xl bg-rose-50 p-2 text-sm text-rose-700">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Btn type="button" onClick={onClose}>Avbryt</Btn>
          <Btn type="submit" variant="primary" disabled={busy}>{busy ? "Sender…" : "Send forespørsel"}</Btn>
        </div>
      </form>
    </div>
  );
}
