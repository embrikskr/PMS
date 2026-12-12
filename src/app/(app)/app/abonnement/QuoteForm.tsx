"use client";
import { useState } from "react";
import { useAppT } from "@/components/app/AppI18n";
import { Btn, Field, inputClass } from "@/components/payments/ui";
import { billingText } from "@/i18n/messages/app/billing";

export function QuoteForm({ defaultUnits, onClose, onSent }: { defaultUnits: number; onClose: () => void; onSent: () => void }) {
  const { locale } = useAppT();
  const t = billingText[locale].quote;
  const [form, setForm] = useState({ units: String(Math.max(3, defaultUnits)), contactName: "", email: "", phone: "", message: "" });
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
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) return setError((locale === "nb" && data?.error) || t.error);
    onSent();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <h3 className="font-display text-lg font-semibold text-fjord-900">{t.title}</h3>
        <p className="mt-1 text-sm text-muted">{t.intro}</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Field label={t.units}><input required inputMode="numeric" className={inputClass} value={form.units} onChange={set("units")} /></Field>
          <Field label={t.name}><input required className={inputClass} value={form.contactName} onChange={set("contactName")} /></Field>
          <Field label={t.email}><input required type="email" className={inputClass} value={form.email} onChange={set("email")} /></Field>
          <Field label={t.phone}><input className={inputClass} value={form.phone} onChange={set("phone")} /></Field>
          <div className="col-span-2">
            <Field label={t.need}>
              <textarea rows={3} className={inputClass} value={form.message} onChange={set("message")} placeholder={t.needPlaceholder} />
            </Field>
          </div>
        </div>
        {error && <p className="mt-3 rounded-xl bg-rose-50 p-2 text-sm text-rose-700">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Btn type="button" onClick={onClose}>{t.cancel}</Btn>
          <Btn type="submit" variant="primary" disabled={busy}>{busy ? t.sending : t.send}</Btn>
        </div>
      </form>
    </div>
  );
}
