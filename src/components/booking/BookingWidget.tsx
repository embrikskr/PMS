"use client";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import clsx from "clsx";
import { PriceBreakdown } from "@/components/payments/PriceBreakdown";
import { formatMoney, type Currency } from "@/lib/billing/money";
import type { StayQuote } from "@/lib/billing/tax";

type Props = {
  slug: string;
  listing: { id: string; currency: Currency; maxGuests: number; minNights: number };
  accent: string;
  defaults: { checkIn: string; checkOut: string; guests: number };
};

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => {
  const d = new Date(`${s}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const MONTHS = ["januar", "februar", "mars", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "desember"];

export function BookingWidget({ slug, listing, accent, defaults }: Props) {
  const today = iso(new Date());
  const [month, setMonth] = useState(() => (defaults.checkIn || today).slice(0, 7) + "-01");
  const [checkIn, setCheckIn] = useState(defaults.checkIn);
  const [checkOut, setCheckOut] = useState(defaults.checkOut);
  const [adults, setAdults] = useState(defaults.guests);
  const [children, setChildren] = useState(0);
  const [avail, setAvail] = useState<{ blocked: Set<string>; prices: Record<string, number> }>({ blocked: new Set(), prices: {} });
  const [quote, setQuote] = useState<{ available: boolean; reason: string | null; quote: StayQuote | null } | null>(null);
  const [step, setStep] = useState<"dates" | "guest">("dates");
  const [guest, setGuest] = useState({ name: "", email: "", phone: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = `/api/book/${slug}/${listing.id}`;

  useEffect(() => {
    const to = addDays(addDays(month, 31).slice(0, 7) + "-01", 31).slice(0, 7) + "-01";
    fetch(`${base}/availability?from=${month < today ? today : month}&to=${to}`)
      .then((r) => r.json())
      .then((d) => d.blocked && setAvail((a) => ({ blocked: new Set([...a.blocked, ...d.blocked]), prices: { ...a.prices, ...d.prices } })))
      .catch(() => {});
  }, [base, month, today]);

  useEffect(() => {
    if (!checkIn || !checkOut) return setQuote(null);
    let cancelled = false;
    fetch(`${base}/quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ checkIn, checkOut, guests: adults + children }),
    })
      .then((r) => r.json())
      .then((d) => !cancelled && setQuote(d));
    return () => {
      cancelled = true;
    };
  }, [base, checkIn, checkOut, adults, children]);

  function pick(day: string) {
    if (day < today) return;
    if (!checkIn || (checkIn && checkOut) || day <= checkIn) {
      if (avail.blocked.has(day)) return;
      setCheckIn(day);
      setCheckOut("");
      return;
    }
    // Utsjekk kan være på en opptatt dag (noen sjekker inn den dagen), men ingen natt i mellom kan være opptatt.
    for (let d = checkIn; d < day; d = addDays(d, 1)) if (avail.blocked.has(d)) return setCheckIn(day);
    setCheckOut(day);
  }

  async function reserve(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(`${base}/reserve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ checkIn, checkOut, adults, children, guest: { name: guest.name, email: guest.email, phone: guest.phone }, note: guest.note }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Noe gikk galt");
      setBusy(false);
      return;
    }
    window.location.href = data.payUrl;
  }

  const months = [month, addDays(month, 31).slice(0, 7) + "-01"];
  const nights = checkIn && checkOut ? Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 864e5) : 0;
  const input = "h-10 w-full rounded-xl px-3 text-sm ring-1 ring-sand-300 outline-none focus:ring-2";

  return (
    <aside className="h-fit rounded-3xl border border-sand-200 bg-white p-5 shadow-lg lg:sticky lg:top-24">
      {step === "dates" ? (
        <>
          <div className="mb-3 flex items-center justify-between">
            <button
              aria-label="Forrige måned"
              className="cursor-pointer rounded-lg p-1.5 hover:bg-sand-100 disabled:opacity-30"
              disabled={month <= today.slice(0, 7) + "-01"}
              onClick={() => setMonth(addDays(month, -1).slice(0, 7) + "-01")}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-medium">Velg datoer</span>
            <button aria-label="Neste måned" className="cursor-pointer rounded-lg p-1.5 hover:bg-sand-100" onClick={() => setMonth(months[1])}>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            {months.map((m) => (
              <Month key={m} first={m} today={today} checkIn={checkIn} checkOut={checkOut} blocked={avail.blocked} prices={avail.prices} currency={listing.currency} accent={accent} onPick={pick} />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <label className="text-xs text-muted">Voksne
              <select className={input} value={adults} onChange={(e) => setAdults(Number(e.target.value))}>
                {Array.from({ length: listing.maxGuests }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
              </select>
            </label>
            <label className="text-xs text-muted">Barn
              <select className={input} value={children} onChange={(e) => setChildren(Number(e.target.value))}>
                {Array.from({ length: Math.max(1, listing.maxGuests - adults + 1) }, (_, i) => <option key={i} value={i}>{i}</option>)}
              </select>
            </label>
          </div>
          <div className="mt-4 border-t border-sand-200 pt-4">
            {!checkIn ? (
              <p className="text-sm text-muted">Velg innsjekk. Minst {listing.minNights} netter.</p>
            ) : !checkOut ? (
              <p className="text-sm text-muted">Velg utsjekk.</p>
            ) : !quote ? (
              <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted" />
            ) : quote.available && quote.quote ? (
              <>
                <PriceBreakdown quote={quote.quote} compact />
                <button
                  onClick={() => setStep("guest")}
                  className="mt-4 h-12 w-full cursor-pointer rounded-xl font-semibold text-white"
                  style={{ background: accent }}
                >
                  Book {nights} netter
                </button>
                <p className="mt-2 text-center text-xs text-muted">Du betaler ikke ennå</p>
              </>
            ) : (
              <p className="rounded-xl bg-sol-50 p-3 text-sm text-sol-600">{quote.reason}</p>
            )}
          </div>
        </>
      ) : (
        <form onSubmit={reserve} className="space-y-3">
          <button type="button" onClick={() => setStep("dates")} className="cursor-pointer text-sm text-muted hover:text-ink">← Endre datoer</button>
          <p className="text-sm">
            <span className="font-medium">{new Date(checkIn).toLocaleDateString("nb-NO", { day: "numeric", month: "short" })} – {new Date(checkOut).toLocaleDateString("nb-NO", { day: "numeric", month: "short", year: "numeric" })}</span>
            <span className="text-muted"> · {nights} netter · {adults + children} gjester</span>
          </p>
          <label className="block text-xs text-muted">Fullt navn<input required autoComplete="name" className={input} value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} /></label>
          <label className="block text-xs text-muted">E-post<input required type="email" autoComplete="email" className={input} value={guest.email} onChange={(e) => setGuest({ ...guest, email: e.target.value })} /></label>
          <label className="block text-xs text-muted">Mobil (for Vipps)<input type="tel" autoComplete="tel" className={input} value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: e.target.value })} placeholder="+47" /></label>
          <label className="block text-xs text-muted">Melding til verten (valgfritt)<textarea rows={2} className={clsx(input, "h-auto py-2")} value={guest.note} onChange={(e) => setGuest({ ...guest, note: e.target.value })} /></label>
          {quote?.quote && <PriceBreakdown quote={quote.quote} />}
          {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">{error}</p>}
          <button disabled={busy} className="flex h-12 w-full cursor-pointer items-center justify-center rounded-xl font-semibold text-white disabled:opacity-60" style={{ background: accent }}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : "Gå til betaling"}
          </button>
          <p className="text-center text-xs text-muted">Datoene holdes for deg i 30 minutter mens du betaler.</p>
        </form>
      )}
    </aside>
  );
}

function Month({
  first,
  today,
  checkIn,
  checkOut,
  blocked,
  prices,
  currency,
  accent,
  onPick,
}: {
  first: string;
  today: string;
  checkIn: string;
  checkOut: string;
  blocked: Set<string>;
  prices: Record<string, number>;
  currency: Currency;
  accent: string;
  onPick: (d: string) => void;
}) {
  const days = useMemo(() => {
    const start = new Date(`${first}T00:00:00Z`);
    const offset = (start.getUTCDay() + 6) % 7; // mandag først
    const out: (string | null)[] = Array(offset).fill(null);
    for (let d = first; d.slice(0, 7) === first.slice(0, 7); d = addDays(d, 1)) out.push(d);
    return out;
  }, [first]);
  const [y, m] = first.split("-").map(Number);
  return (
    <div>
      <p className="mb-2 text-center text-sm font-semibold capitalize">{MONTHS[m - 1]} {y}</p>
      <div className="grid grid-cols-7 gap-y-1 text-center text-[11px] text-muted">
        {["ma", "ti", "on", "to", "fr", "lø", "sø"].map((d) => <span key={d}>{d}</span>)}
        {days.map((d, i) => {
          if (!d) return <span key={i} />;
          const past = d < today;
          const taken = blocked.has(d);
          const selected = d === checkIn || d === checkOut;
          const inRange = checkIn && checkOut && d > checkIn && d < checkOut;
          return (
            <button
              key={d}
              type="button"
              disabled={past}
              onClick={() => onPick(d)}
              className={clsx(
                "flex h-11 flex-col items-center justify-center rounded-lg text-sm transition",
                past && "text-sand-300",
                taken && !past && "text-sand-300 line-through",
                !past && !taken && !selected && "cursor-pointer text-ink hover:bg-sand-100",
                inRange && "bg-sand-100",
                selected && "font-semibold text-white",
              )}
              style={selected ? { background: accent } : undefined}
              aria-label={`${d}${taken ? ", opptatt" : ""}`}
            >
              {Number(d.slice(8))}
              {!past && !taken && prices[d] && (
                <span className={clsx("text-[9px] leading-none", selected ? "text-white/80" : "text-muted")}>
                  {formatMoney(prices[d], currency).replace(/\s?kr$/, "")}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
