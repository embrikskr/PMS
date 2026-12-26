"use client";
import { ct } from "@/lib/checkin/i18n";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import clsx from "clsx";
import type { Currency } from "@/lib/billing/money";
import type { StayQuote } from "@/lib/billing/tax";
import { bt, fmtDate, fmtMoney, LANGS, LOCALE, type BookingText } from "@/lib/booking/i18n";
import type { GuestLang } from "@/lib/guest-lang";

type Props = {
  slug: string;
  listing: { id: string; currency: Currency; maxGuests: number; minNights: number };
  accent: string;
  defaults: { checkIn: string; checkOut: string; guests: number };
  /** Gjestens språk. Uten denne brukes cookien guest_lang, ellers sidens språk. */
  lang?: GuestLang;
};

type Terms = {
  policy: { id: string; lines: string[] };
  houseRules: string[];
  protection?: string[];
  termsUrl: string;
  checkin?: { lines: string[]; contractUrl: string | null };
  holdMinutes: number;
};
type QuoteState = { available: boolean; reason: string | null; quote: StayQuote | null; terms?: Terms };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => {
  const d = new Date(`${s}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const isLang = (v: unknown): v is GuestLang => typeof v === "string" && (LANGS as string[]).includes(v);

/** Språk når siden ikke sender det inn: cookie, så <html lang>. */
function detectLang(): GuestLang | null {
  const c = document.cookie.match(/(?:^|;\s*)guest_lang=([a-z]{2})/)?.[1];
  if (isLang(c)) return c;
  const h = document.documentElement.lang.toLowerCase().split("-")[0];
  return isLang(h) ? h : h === "no" ? "nb" : null;
}

export function BookingWidget({ slug, listing, accent, defaults, lang: langProp }: Props) {
  const today = iso(new Date());
  const [lang, setLang] = useState<GuestLang>(langProp ?? "nb");
  useEffect(() => {
    if (langProp) return setLang(langProp);
    const l = detectLang();
    if (l) setLang(l);
  }, [langProp]);
  const t = bt(lang);

  const [month, setMonth] = useState(() => (defaults.checkIn || today).slice(0, 7) + "-01");
  const [checkIn, setCheckIn] = useState(defaults.checkIn);
  const [checkOut, setCheckOut] = useState(defaults.checkOut);
  const [adults, setAdults] = useState(defaults.guests);
  const [children, setChildren] = useState(0);
  const [avail, setAvail] = useState<{ blocked: Set<string>; prices: Record<string, number> }>({ blocked: new Set(), prices: {} });
  const [refresh, setRefresh] = useState(0);
  const [quote, setQuote] = useState<QuoteState | null>(null);
  const [step, setStep] = useState<"dates" | "guest">("dates");
  const [guest, setGuest] = useState({ name: "", email: "", phone: "", note: "", website: "" });
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = `/api/book/${slug}/${listing.id}`;

  useEffect(() => {
    const to = addDays(addDays(month, 31).slice(0, 7) + "-01", 31).slice(0, 7) + "-01";
    const from = month < today ? today : month;
    fetch(`${base}/availability?from=${from}&to=${to}`)
      .then((r) => r.json())
      .then(
        (d: { blocked?: string[]; prices?: Record<string, number> }) =>
          d.blocked &&
          setAvail((a) => {
            // Erstatt perioden vi hentet, så netter som er frigitt (utløpt reservasjon) blir ledige igjen.
            const blocked = new Set([...a.blocked].filter((n) => n < from || n >= to));
            for (const n of d.blocked ?? []) blocked.add(n);
            return { blocked, prices: { ...a.prices, ...d.prices } };
          }),
      )
      .catch(() => {});
  }, [base, month, today, refresh]);

  useEffect(() => {
    if (!checkIn || !checkOut) return setQuote(null);
    let cancelled = false;
    fetch(`${base}/quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ checkIn, checkOut, guests: adults + children, lang }),
    })
      .then((r) => r.json())
      .then((d: QuoteState & { error?: string }) => !cancelled && setQuote(d.error ? { available: false, reason: d.error, quote: null } : d))
      .catch(() => !cancelled && setQuote({ available: false, reason: bt(lang).errGeneric, quote: null }));
    return () => {
      cancelled = true;
    };
  }, [base, checkIn, checkOut, adults, children, lang]);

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
    if (!accepted) return setError(t.errTerms);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${base}/reserve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          checkIn,
          checkOut,
          adults,
          children,
          guest: { name: guest.name, email: guest.email, phone: guest.phone },
          note: guest.note,
          acceptTerms: accepted,
          website: guest.website,
          lang,
        }),
      });
      const data = (await res.json()) as { payUrl?: string; error?: string; code?: string };
      if (!res.ok || !data.payUrl) {
        setError(data.error ?? t.errGeneric);
        setBusy(false);
        if (data.code === "just_taken") {
          // Noen andre rakk det: vis kalenderen på nytt med oppdatert ledighet.
          setCheckIn("");
          setCheckOut("");
          setStep("dates");
          setRefresh((n) => n + 1);
        }
        return;
      }
      window.location.href = data.payUrl;
    } catch {
      setError(t.errGeneric);
      setBusy(false);
    }
  }

  const months = [month, addDays(month, 31).slice(0, 7) + "-01"];
  const nights = checkIn && checkOut ? Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 864e5) : 0;
  const input = "h-10 w-full rounded-xl px-3 text-sm ring-1 ring-sand-300 outline-none focus:ring-2";
  const terms = quote?.terms;

  return (
    <aside className="h-fit rounded-3xl border border-sand-200 bg-white p-5 shadow-lg lg:sticky lg:top-24" lang={lang}>
      {step === "dates" ? (
        <>
          <div className="mb-3 flex items-center justify-between">
            <button
              aria-label={t.prevMonth}
              className="cursor-pointer rounded-lg p-1.5 hover:bg-sand-100 disabled:opacity-30"
              disabled={month <= today.slice(0, 7) + "-01"}
              onClick={() => setMonth(addDays(month, -1).slice(0, 7) + "-01")}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-medium">{t.selectDates}</span>
            <button aria-label={t.nextMonth} className="cursor-pointer rounded-lg p-1.5 hover:bg-sand-100" onClick={() => setMonth(months[1])}>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          {error && <p className="mb-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">{error}</p>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            {months.map((m) => (
              <Month key={m} first={m} today={today} checkIn={checkIn} checkOut={checkOut} blocked={avail.blocked} prices={avail.prices} accent={accent} lang={lang} t={t} onPick={(d) => { setError(null); pick(d); }} />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <label className="text-xs text-muted">{t.adults}
              <select className={input} value={adults} onChange={(e) => setAdults(Number(e.target.value))}>
                {Array.from({ length: listing.maxGuests }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
              </select>
            </label>
            <label className="text-xs text-muted">{t.children}
              <select className={input} value={children} onChange={(e) => setChildren(Number(e.target.value))}>
                {Array.from({ length: Math.max(1, listing.maxGuests - adults + 1) }, (_, i) => <option key={i} value={i}>{i}</option>)}
              </select>
            </label>
          </div>
          <div className="mt-4 border-t border-sand-200 pt-4">
            {!checkIn ? (
              <p className="text-sm text-muted">{t.pickCheckIn(listing.minNights)}</p>
            ) : !checkOut ? (
              <p className="text-sm text-muted">{t.pickCheckOut}</p>
            ) : !quote ? (
              <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted" />
            ) : quote.available && quote.quote ? (
              <>
                <Price quote={quote.quote} lang={lang} t={t} compact />
                <button
                  onClick={() => { setError(null); setStep("guest"); }}
                  className="mt-4 h-12 w-full cursor-pointer rounded-xl font-semibold text-white"
                  style={{ background: accent }}
                >
                  {t.bookNights(nights)}
                </button>
                <p className="mt-2 text-center text-xs text-muted">{t.notChargedYet}</p>
              </>
            ) : (
              <p className="rounded-xl bg-sol-50 p-3 text-sm text-sol-600">{quote.reason}</p>
            )}
          </div>
        </>
      ) : (
        <form onSubmit={reserve} className="space-y-3">
          <button type="button" onClick={() => setStep("dates")} className="cursor-pointer text-sm text-muted hover:text-ink">← {t.changeDates}</button>
          <p className="text-sm">
            <span className="font-medium">{fmtDate(checkIn, lang, { day: "numeric", month: "short" })} – {fmtDate(checkOut, lang, { day: "numeric", month: "short", year: "numeric" })}</span>
            <span className="text-muted"> · {t.nights(nights)} · {t.guests(adults + children)}</span>
          </p>
          <label className="block text-xs text-muted">{t.fullName}<input required maxLength={120} autoComplete="name" className={input} value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} /></label>
          <label className="block text-xs text-muted">{t.email}<input required type="email" autoComplete="email" className={input} value={guest.email} onChange={(e) => setGuest({ ...guest, email: e.target.value })} /></label>
          <label className="block text-xs text-muted">{t.phone}<input type="tel" autoComplete="tel" className={input} value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: e.target.value })} /></label>
          <label className="block text-xs text-muted">{t.noteToHost}<textarea rows={2} maxLength={1000} className={clsx(input, "h-auto py-2")} value={guest.note} onChange={(e) => setGuest({ ...guest, note: e.target.value })} /></label>
          {/* Felle for roboter: skjult for mennesker og skjermlesere. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>Website<input tabIndex={-1} autoComplete="off" name="website" value={guest.website} onChange={(e) => setGuest({ ...guest, website: e.target.value })} /></label>
          </div>

          {quote?.quote && (
            <section>
              <h3 className="mb-2 text-sm font-semibold">{t.priceTitle}</h3>
              <Price quote={quote.quote} lang={lang} t={t} protection={terms?.protection} />
            </section>
          )}
          {terms && (
            <section className="rounded-xl bg-sand-50 p-3 text-sm ring-1 ring-sand-200">
              <h3 className="font-semibold">{t.cancellationTitle}</h3>
              <ul className="mt-1 space-y-0.5 text-[13px] text-ink/80">
                {terms.policy.lines.map((l) => <li key={l}>{l}</li>)}
              </ul>
              {terms.houseRules.length > 0 && (
                <>
                  <h3 className="mt-3 font-semibold">{t.houseRulesTitle}</h3>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[13px] text-ink/80">
                    {terms.houseRules.map((l) => <li key={l}>{l}</li>)}
                  </ul>
                </>
              )}
              {terms.checkin && terms.checkin.lines.length > 0 && (
                <>
                  <h3 className="mt-3 font-semibold">{ct(lang).beforeTitle}</h3>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[13px] text-ink/80">
                    {terms.checkin.lines.map((l) => <li key={l}>{l}</li>)}
                  </ul>
                  {terms.checkin.contractUrl && (
                    <a href={terms.checkin.contractUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[13px] font-medium underline">
                      {ct(lang).readContract}
                    </a>
                  )}
                </>
              )}
            </section>
          )}
          <label className="flex cursor-pointer items-start gap-2 text-sm">
            <input type="checkbox" required checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {t.acceptBefore}
              <a href={terms?.termsUrl ?? `/book/${slug}/vilkar?lang=${lang}`} target="_blank" rel="noreferrer" className="font-medium underline">{t.acceptLink}</a>
              {t.acceptAfter}
            </span>
          </label>
          {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">{error}</p>}
          <button disabled={busy || !quote?.available} className="flex h-12 w-full cursor-pointer items-center justify-center rounded-xl font-semibold text-white disabled:opacity-60" style={{ background: accent }}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : t.goToPayment}
          </button>
          <p className="text-center text-xs text-muted">{t.holdNote(terms?.holdMinutes ?? 30)}</p>
        </form>
      )}
    </aside>
  );
}

/** Full prisoppstilling på gjestens språk: linjer, total, mva og avgifter. */
function Price({ quote, lang, t, compact, protection }: { quote: StayQuote; lang: GuestLang; t: BookingText; compact?: boolean; protection?: string[] }) {
  const c = quote.currency;
  const money = (n: number, decimals?: boolean) => fmtMoney(n, c, lang, decimals === undefined ? undefined : { decimals });
  return (
    <div className="text-sm">
      <ul className="space-y-2">
        {quote.lines.map((l, i) => (
          <li key={i} className="flex items-baseline justify-between gap-4">
            <span className="text-ink">{l.description}</span>
            <span className="tabular-nums text-ink">{money(l.gross)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-baseline justify-between border-t border-sand-200 pt-3 text-base font-semibold">
        <span>{t.total}</span>
        <span className="tabular-nums">{money(quote.grossTotal, true)}</span>
      </div>
      {!compact && (
        <div className="mt-2 space-y-0.5 text-xs text-muted">
          {quote.vatTotal > 0 ? <div>{t.inclVat(quote.vatLabel, money(quote.vatTotal, true))}</div> : <div>{t.noVat}</div>}
          {/* Skadegebyr eller depositum, forklart slik verten har satt det opp. */}
          {protection?.length ? protection.map((l) => <div key={l}>{l}</div>) : quote.depositTotal > 0 && <div>{t.depositNote(money(quote.depositTotal))}</div>}
        </div>
      )}
    </div>
  );
}

function Month({
  first,
  today,
  checkIn,
  checkOut,
  blocked,
  prices,
  accent,
  lang,
  t,
  onPick,
}: {
  first: string;
  today: string;
  checkIn: string;
  checkOut: string;
  blocked: Set<string>;
  prices: Record<string, number>;
  accent: string;
  lang: GuestLang;
  t: BookingText;
  onPick: (d: string) => void;
}) {
  const days = useMemo(() => {
    const start = new Date(`${first}T00:00:00Z`);
    const offset = (start.getUTCDay() + 6) % 7; // mandag først
    const out: (string | null)[] = Array(offset).fill(null);
    for (let d = first; d.slice(0, 7) === first.slice(0, 7); d = addDays(d, 1)) out.push(d);
    return out;
  }, [first]);
  // 2024-01-01 var en mandag.
  const weekdays = useMemo(() => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(LOCALE[lang], { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i))).slice(0, 2)), [lang]);
  const compact = useMemo(() => new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: 0 }), [lang]);
  return (
    <div>
      <p className="mb-2 text-center text-sm font-semibold capitalize">{fmtDate(first, lang, { month: "long", year: "numeric" })}</p>
      <div className="grid grid-cols-7 gap-y-1 text-center text-[11px] text-muted">
        {weekdays.map((d) => <span key={d}>{d}</span>)}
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
              aria-label={`${fmtDate(d, lang, { day: "numeric", month: "long" })}${taken ? `, ${t.taken}` : ""}`}
            >
              {Number(d.slice(8))}
              {!past && !taken && prices[d] && (
                <span className={clsx("text-[9px] leading-none", selected ? "text-white/80" : "text-muted")}>{compact.format(prices[d] / 100)}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
