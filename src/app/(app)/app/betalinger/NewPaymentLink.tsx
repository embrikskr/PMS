"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Link2, Plus } from "lucide-react";
import { Btn, Field, inputClass } from "@/components/payments/ui";
import { PriceBreakdown } from "@/components/payments/PriceBreakdown";
import { toMinor } from "@/lib/billing/money";
import type { StayQuote } from "@/lib/billing/tax";

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function NewPaymentLink() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    guestName: "",
    guestEmail: "",
    guestPhone: "",
    property: "Fjordhytta Kvaløya",
    checkIn: addDays(today, 14),
    checkOut: addDays(today, 17),
    guests: "2",
    nightly: "1890",
    cleaning: "750",
  });
  const [quote, setQuote] = useState<StayQuote | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const nights = Math.max(0, Math.round((Date.parse(form.checkOut) - Date.parse(form.checkIn)) / 864e5));

  const lines = () => [
    { kind: "accommodation" as const, description: `${nights} netter`, amount: toMinor(Number(form.nightly) || 0), quantity: nights },
    ...(Number(form.cleaning) > 0 ? [{ kind: "cleaning" as const, description: "Sluttrengjøring", amount: toMinor(Number(form.cleaning)) }] : []),
  ];

  useEffect(() => {
    if (!open || nights <= 0) return;
    const t = setTimeout(async () => {
      const res = await fetch("/api/payments/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkIn: form.checkIn, nights, lines: lines() }),
      });
      if (res.ok) setQuote(await res.json());
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, form.checkIn, form.checkOut, form.nightly, form.cleaning]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (nights <= 0) return setError("Utsjekk må være etter innsjekk");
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
          imageUrl: "https://images.unsplash.com/photo-1792273879698-35387f47a4da?auto=format&fit=crop&w=1200&q=75",
        },
        lines: lines(),
      }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error ?? "Kunne ikke lage lenken");
    setLink(data.url);
    router.refresh();
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <Btn variant="primary" onClick={() => { setOpen(true); setLink(null); }}>
        <Plus className="h-4 w-4" /> Ny betalingslenke
      </Btn>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/40 p-4" role="dialog" aria-modal="true" onClick={() => setOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-fjord-900">
              <Link2 className="h-5 w-5 text-fjord-400" /> Ny betalingslenke
            </h3>
            {link ? (
              <div className="mt-4 space-y-3">
                <p className="text-sm text-muted">Send denne lenken til gjesten. De kan betale med Vipps MobilePay eller kort.</p>
                <div className="flex gap-2">
                  <input readOnly value={link} className={inputClass} onFocus={(e) => e.currentTarget.select()} />
                  <Btn onClick={() => navigator.clipboard.writeText(link)}>Kopier</Btn>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <a href={link} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-xl px-3.5 text-sm font-medium ring-1 ring-sand-300 hover:bg-sand-100">Åpne</a>
                  <Btn variant="primary" onClick={() => setOpen(false)}>Ferdig</Btn>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-4 grid gap-6 md:grid-cols-[1fr_280px]">
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2"><Field label="Gjest"><input required className={inputClass} value={form.guestName} onChange={set("guestName")} placeholder="Fullt navn" /></Field></div>
                  <Field label="E-post"><input type="email" className={inputClass} value={form.guestEmail} onChange={set("guestEmail")} /></Field>
                  <Field label="Mobil" hint="Fylles inn i Vipps"><input className={inputClass} value={form.guestPhone} onChange={set("guestPhone")} placeholder="+47" /></Field>
                  <div className="col-span-2"><Field label="Eiendom"><input required className={inputClass} value={form.property} onChange={set("property")} /></Field></div>
                  <Field label="Innsjekk"><input type="date" required className={inputClass} value={form.checkIn} onChange={set("checkIn")} /></Field>
                  <Field label="Utsjekk"><input type="date" required className={inputClass} value={form.checkOut} onChange={set("checkOut")} /></Field>
                  <Field label="Pris per natt (kr)"><input inputMode="decimal" className={inputClass} value={form.nightly} onChange={set("nightly")} /></Field>
                  <Field label="Rengjøring (kr)"><input inputMode="decimal" className={inputClass} value={form.cleaning} onChange={set("cleaning")} /></Field>
                  <Field label="Gjester"><input inputMode="numeric" className={inputClass} value={form.guests} onChange={set("guests")} /></Field>
                </div>
                <div className="rounded-xl bg-sand-50 p-4">
                  <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted">Gjesten betaler</p>
                  {quote ? <PriceBreakdown quote={quote} /> : <p className="text-sm text-muted">Fyll inn datoer og pris.</p>}
                </div>
                {error && <p className="rounded-xl bg-rose-50 p-2 text-sm text-rose-700 md:col-span-2">{error}</p>}
                <div className="flex justify-end gap-2 md:col-span-2">
                  <Btn type="button" onClick={() => setOpen(false)}>Avbryt</Btn>
                  <Btn type="submit" variant="primary">Lag lenke</Btn>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
