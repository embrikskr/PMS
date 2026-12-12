"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Link2, Plus } from "lucide-react";
import { Btn, Field, inputClass } from "@/components/payments/ui";
import { PriceBreakdown } from "@/components/payments/PriceBreakdown";
import { useAppT } from "@/components/app/AppI18n";
import { currencyUnit } from "@/components/payments/format";
import { paymentsText } from "@/i18n/messages/app/payments";
import { getCurrency } from "@/lib/app/format";
import { toMinor } from "@/lib/billing/money";
import type { StayQuote } from "@/lib/billing/tax";

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function NewPaymentLink({ cardReady = true }: { /** false når gjesten ikke har noen måte å betale på (Stripe ikke satt opp). */ cardReady?: boolean }) {
  const router = useRouter();
  const { locale } = useAppT();
  const t = paymentsText[locale].newLink;
  const unit = currencyUnit(getCurrency());
  const [open, setOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    guestName: "",
    guestEmail: "",
    guestPhone: "",
    property: "",
    checkIn: addDays(today, 14),
    checkOut: addDays(today, 17),
    guests: "2",
    nightly: "",
    cleaning: "",
  });
  const [quote, setQuote] = useState<StayQuote | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const nights = Math.max(0, Math.round((Date.parse(form.checkOut) - Date.parse(form.checkIn)) / 864e5));

  // Beskrivelsene lagres på betalingen og gjenkjennes av gjestesidens oversettelse (lineLabel): la dem stå på norsk.
  const lines = () => [
    { kind: "accommodation" as const, description: `${nights} netter`, amount: toMinor(Number(form.nightly) || 0), quantity: nights },
    ...(Number(form.cleaning) > 0 ? [{ kind: "cleaning" as const, description: "Sluttrengjøring", amount: toMinor(Number(form.cleaning)) }] : []),
  ];

  useEffect(() => {
    if (!open || nights <= 0 || !(Number(form.nightly) > 0)) return;
    const timer = setTimeout(async () => {
      const res = await fetch("/api/payments/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkIn: form.checkIn, nights, lines: lines() }),
      });
      if (res.ok) setQuote(await res.json());
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, form.checkIn, form.checkOut, form.nightly, form.cleaning]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (nights <= 0) return setError(t.errDates);
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        guest: { name: form.guestName, email: form.guestEmail || undefined, phone: form.guestPhone || undefined },
        stay: {
          propertyName: form.property,
          checkIn: form.checkIn,
          checkOut: form.checkOut,
          nights,
          guests: Number(form.guests) || 1,
        },
        lines: lines(),
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.url) return setError((locale === "nb" && data?.error) || t.errCreate);
    setLink(data.url);
    router.refresh();
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <Btn variant="primary" onClick={() => { setOpen(true); setLink(null); }}>
        <Plus className="h-4 w-4" /> {t.title}
      </Btn>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/40 p-4" role="dialog" aria-modal="true" onClick={() => setOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-fjord-900">
              <Link2 className="h-5 w-5 text-fjord-400" /> {t.title}
            </h3>
            {link ? (
              <div className="mt-4 space-y-3">
                {cardReady ? (
                  <p className="text-sm text-muted">{t.send}</p>
                ) : (
                  <p className="rounded-xl bg-sol-50 p-3 text-sm text-sol-600" role="status">{t.noCard}</p>
                )}
                <div className="flex gap-2">
                  <input readOnly value={link} className={inputClass} onFocus={(e) => e.currentTarget.select()} />
                  <Btn onClick={() => navigator.clipboard.writeText(link)}>{t.copy}</Btn>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <a href={link} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-xl px-3.5 text-sm font-medium ring-1 ring-sand-300 hover:bg-sand-100">{t.open}</a>
                  <Btn variant="primary" onClick={() => setOpen(false)}>{t.done}</Btn>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-4 grid gap-6 md:grid-cols-[1fr_280px]">
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2"><Field label={t.guest}><input required className={inputClass} value={form.guestName} onChange={set("guestName")} placeholder={t.fullName} /></Field></div>
                  <Field label={t.email}><input type="email" className={inputClass} value={form.guestEmail} onChange={set("guestEmail")} /></Field>
                  <Field label={t.mobile} hint={t.optional}><input className={inputClass} value={form.guestPhone} onChange={set("guestPhone")} placeholder="+47" /></Field>
                  <div className="col-span-2"><Field label={t.property}><input required className={inputClass} value={form.property} onChange={set("property")} /></Field></div>
                  <Field label={t.checkIn}><input type="date" required className={inputClass} value={form.checkIn} onChange={set("checkIn")} /></Field>
                  <Field label={t.checkOut}><input type="date" required className={inputClass} value={form.checkOut} onChange={set("checkOut")} /></Field>
                  <Field label={t.nightly(unit)}><input inputMode="decimal" className={inputClass} value={form.nightly} onChange={set("nightly")} /></Field>
                  <Field label={t.cleaning(unit)}><input inputMode="decimal" className={inputClass} value={form.cleaning} onChange={set("cleaning")} /></Field>
                  <Field label={t.guests}><input inputMode="numeric" className={inputClass} value={form.guests} onChange={set("guests")} /></Field>
                </div>
                <div className="rounded-xl bg-sand-50 p-4">
                  <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted">{t.guestPays}</p>
                  {quote ? <PriceBreakdown quote={quote} lang={locale} /> : <p className="text-sm text-muted">{t.fillIn}</p>}
                </div>
                {error && <p className="rounded-xl bg-rose-50 p-2 text-sm text-rose-700 md:col-span-2">{error}</p>}
                <div className="flex justify-end gap-2 md:col-span-2">
                  <Btn type="button" onClick={() => setOpen(false)}>{t.cancel}</Btn>
                  <Btn type="submit" variant="primary">{t.create}</Btn>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
