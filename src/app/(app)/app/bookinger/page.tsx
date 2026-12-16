"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { useRouter, useSearchParams } from "next/navigation";
import { addDays, differenceInCalendarDays, format } from "date-fns";
import { Download, Plus, Search, X, CreditCard } from "lucide-react";
import { Badge, Button, Card, PageHeader, Photo, Tabs, Avatar } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { kr } from "@/lib/app/format";
import { useAppT } from "@/components/app/AppI18n";
import { bookingsText, channelLabel, quoteReasonText } from "@/i18n/messages/app/bookings";
import { rangeOf } from "../kalender/fmt";
import type { ChannelId } from "@/lib/app/types";
import { statusTone } from "@/lib/app/format";
import { img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import type { Quote } from "@/lib/data/types";
import { NOT_AVAILABLE } from "@/lib/data/pricing";
import { createBookingAction, quoteAction } from "../actions";
import { isAbandonedHold, withoutAbandonedHolds } from "@/lib/app/holds";


type View = "kommende" | "inne" | "tidligere" | "alle";

function BookingsInner() {
  const { guestFor, bookings, getProperty, properties, today } = useData();
  const { locale } = useAppT();
  const t = bookingsText[locale];
  const params = useSearchParams();
  const router = useRouter();
  const [view, setView] = useState<View>("kommende");
  const [q, setQ] = useState("");
  const [channel, setChannel] = useState<ChannelId | "alle">("alle");
  const [prop, setProp] = useState("alle");
  // Forlatte betalingsforsøk (utløpte, ubetalte hold) er ikke ekte avbestillinger: skjult til verten ber om dem.
  const [showAbandoned, setShowAbandoned] = useState(false);
  const abandonedCount = useMemo(() => bookings.filter(isAbandonedHold).length, [bookings]);

  const list = useMemo(() => {
    return (showAbandoned ? bookings : withoutAbandonedHolds(bookings))
      // Sperringer (også de som kommer fra kanalkalenderne) hører til i kalenderen, ikke i bookinglisten.
      .filter((b) => b.kind !== "block")
      .filter((b) => {
        if (view === "kommende") return b.checkIn > today && b.status !== "avbestilt";
        if (view === "inne") return b.status === "innsjekket";
        if (view === "tidligere") return b.status === "fullført";
        return true;
      })
      .filter((b) => channel === "alle" || b.channel === channel)
      .filter((b) => prop === "alle" || b.propertyId === prop)
      .filter((b) => {
        if (!q) return true;
        const s = q.toLowerCase();
        return b.code.toLowerCase().includes(s) || guestFor(b).name.toLowerCase().includes(s) || getProperty(b.propertyId).name.toLowerCase().includes(s);
      })
      .sort((a, b) => (view === "tidligere" ? +b.checkIn - +a.checkIn : +a.checkIn - +b.checkIn));
  }, [view, q, channel, prop, bookings, getProperty, guestFor, today, showAbandoned]);

  // Verdien teller bare bookinger som faktisk gjelder (ikke avbestilte eller forlatte forsøk).
  const total = list.filter((b) => b.status !== "avbestilt").reduce((s, b) => s + b.total, 0);

  function exportCsv() {
    const cell = (v: string | number) => {
      const s = String(v);
      // Celler som starter med =, +, - eller @ tolkes som formler i regneark: nøytraliser dem.
      const safe = typeof v === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const rows = [
      t.csvHead,
      ...list.map((b) => [b.code, guestFor(b).name, getProperty(b.propertyId).name, format(b.checkIn, "yyyy-MM-dd"), format(b.checkOut, "yyyy-MM-dd"), b.nights, b.adults + b.children, channelLabel(b.channel, locale), t.status[b.status], b.total, b.paid]),
    ];
    const csv = "\uFEFF" + rows.map((r) => r.map(cell).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${t.csvFile}-${format(today, "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <PageHeader
        title={t.title}
        subtitle={t.summary(list.length, kr(total))}
        translated
        actions={
          <>
            <Button onClick={exportCsv} disabled={list.length === 0}><Download className="h-4 w-4" />{t.exportCsv}</Button>
            <Button variant="primary" onClick={() => router.push("/app/bookinger?ny=1")}><Plus className="h-4 w-4" />{t.newBooking}</Button>
          </>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-sand-200 p-4">
          <Tabs
            value={view}
            onChange={setView}
            tabs={[
              { id: "kommende", label: t.tabUpcoming },
              { id: "inne", label: t.tabInHouse },
              { id: "tidligere", label: t.tabPast },
              { id: "alle", label: t.tabAll },
            ]}
          />
          <div className="flex h-9 flex-1 items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-sand-300 sm:max-w-xs">
            <Search className="h-4 w-4 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.searchPh} className="w-full bg-transparent text-sm outline-none" />
          </div>
          <select value={channel} onChange={(e) => setChannel(e.target.value as ChannelId | "alle")} className="h-9 rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300">
            <option value="alle">{t.allChannels}</option>
            {(["airbnb", "booking", "vrbo", "expedia", "google", "direct"] as ChannelId[]).map((c) => <option key={c} value={c}>{channelLabel(c, locale)}</option>)}
          </select>
          <select value={prop} onChange={(e) => setProp(e.target.value)} className="h-9 rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300">
            <option value="alle">{t.allProperties}</option>
            {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-sand-200 text-left text-xs text-muted">
                <th className="px-4 py-2.5 font-medium">{t.thGuest}</th>
                <th className="px-4 py-2.5 font-medium">{t.thProperty}</th>
                <th className="px-4 py-2.5 font-medium">{t.thDates}</th>
                <th className="px-4 py-2.5 font-medium">{t.thChannel}</th>
                <th className="px-4 py-2.5 font-medium">{t.thStatus}</th>
                <th className="px-4 py-2.5 font-medium">{t.thPayment}</th>
                <th className="px-4 py-2.5 text-right font-medium">{t.thTotal}</th>
              </tr>
            </thead>
            <tbody>
              {list.slice(0, 80).map((b) => {
                const g = guestFor(b);
                const p = getProperty(b.propertyId);
                const inDays = differenceInCalendarDays(b.checkIn, today);
                // Fra kalendersynk vet vi bare datoene: ingen gjest, antall eller beløp.
                const datesOnly = b.source === "ical" && !b.guestId;
                return (
                  <tr key={b.id} onClick={() => router.push(`/app/bookinger/${b.id}`)} className="cursor-pointer border-b border-sand-100 hover:bg-sand-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={g.name} color={g.avatar} size={32} />
                        <div>
                          <p className="font-medium">{datesOnly ? "" : `${g.flag} `}{g.name}</p>
                          <p className="text-xs text-muted">{b.code}{datesOnly ? "" : ` · ${t.guestsCount(b.adults + b.children)}`}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Photo src={img(p.images[0], 120)} alt="" className="h-8 w-8 rounded-md" />
                        <span>{p.nickname}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p>{rangeOf(b.checkIn, b.checkOut, locale)}</p>
                      <p className="text-xs text-muted">{t.nights(b.nights)}{inDays > 0 && inDays < 15 ? ` · ${t.inDays(inDays)}` : ""}</p>
                    </td>
                    <td className="px-4 py-3"><span className="flex items-center gap-2"><ChannelIcon channel={b.channel} size={22} />{channelLabel(b.channel, locale)}</span></td>
                    <td className="px-4 py-3"><Badge tone={statusTone[b.status]}>{t.status[b.status]}</Badge></td>
                    <td className="px-4 py-3">
                      {datesOnly && b.total === 0 ? <span className="text-xs text-muted">{t.atChannel(channelLabel(b.channel, locale))}</span> : b.paid >= b.total ? <Badge tone="green">{t.paid}</Badge> : b.paid > 0 ? <Badge tone="amber">{t.deposit}</Badge> : <Badge tone="red">{t.unpaid}</Badge>}
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">{datesOnly && b.total === 0 ? <span className="text-muted">–</span> : kr(b.total)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {list.length === 0 && <p className="p-10 text-center text-sm text-muted">{t.empty}</p>}
          {abandonedCount > 0 && view === "alle" && (
            <p className="border-t border-sand-100 px-4 py-3 text-xs text-muted">
              {t.abandoned(showAbandoned, abandonedCount)}{" "}
              <button type="button" onClick={() => setShowAbandoned((v) => !v)} className="cursor-pointer font-medium text-fjord-700 hover:underline">{showAbandoned ? t.hideThem : t.showThem}</button>
            </p>
          )}
        </div>
      </Card>

      {params.get("ny") && properties.length > 0 && <NewBooking initialProperty={params.get("p") ?? properties[0]?.id ?? ""} initialFrom={params.get("fra")} onClose={() => router.push("/app/bookinger")} />}
    </div>
  );
}

function NewBooking({ initialProperty, initialFrom, onClose }: { initialProperty: string; initialFrom?: string | null; onClose: () => void }) {
  const { getProperty, properties, today } = useData();
  const { locale } = useAppT();
  const t = bookingsText[locale];
  const router = useRouter();
  const [pid, setPid] = useState(initialProperty);
  const [from, setFrom] = useState(initialFrom ?? format(addDays(today, 7), "yyyy-MM-dd"));
  const [to, setTo] = useState(format(addDays(initialFrom ? new Date(initialFrom) : addDays(today, 7), 3), "yyyy-MM-dd"));
  const [kind, setKind] = useState<"reservation" | "owner_stay" | "block">("reservation");
  const [channel, setChannel] = useState<ChannelId>("direct");
  const [guest, setGuest] = useState({ name: "", email: "", phone: "" });
  const [guests, setGuests] = useState(2);
  const [notes, setNotes] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: string; code: string } | null>(null);
  const p = getProperty(pid);

  useEffect(() => {
    let alive = true;
    setQuote(null);
    if (!from || !to || to <= from) return;
    const t = setTimeout(async () => {
      const r = await quoteAction(pid, from, to, guests);
      if (alive && r.ok) setQuote(r.data);
    }, 200);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [pid, from, to, guests]);

  const reservation = kind === "reservation";
  const blocked = quote && !quote.available && (reservation || quote.reason === NOT_AVAILABLE);
  const canSave = !!quote && !blocked && (!reservation || guest.name.trim().length > 1) && !saving;

  async function save() {
    setSaving(true);
    setError(null);
    const r = await createBookingAction({
      propertyId: pid,
      checkIn: from,
      checkOut: to,
      adults: guests,
      kind,
      channel: reservation ? channel : "direct",
      source: "manual",
      guest: reservation ? { name: guest.name.trim(), email: guest.email.trim() || undefined, phone: guest.phone.trim() || undefined } : { name: "" },
      notes: notes.trim() || undefined,
    });
    setSaving(false);
    if (r.ok) setDone(r.data);
    else setError(r.error);
  }

  const input = "mt-1 h-10 w-full rounded-xl bg-white px-3 ring-1 ring-sand-300";

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-fjord-950/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-sand-200 px-6 py-4">
          <h2 className="font-display text-xl font-semibold">{t.newBooking}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label={t.close}><X className="h-4 w-4" /></button>
        </div>
        {done ? (
          <div className="p-10 text-center">
            <p className="text-4xl">✅</p>
            <p className="mt-3 font-display text-xl font-semibold">{reservation ? t.created : t.blockedDone}</p>
            <p className="mt-1 text-sm text-muted">
              {reservation ? <>{t.confirmation} <span className="font-mono font-medium text-ink">{done.code}</span>. </> : null}
              {t.closedOnChannels(reservation)}
            </p>
            <div className="mt-6 flex justify-center gap-2">
              <Button onClick={onClose}>{t.done}</Button>
              {reservation && <Button variant="primary" onClick={() => router.push(`/app/bookinger/${done.id}`)}>{t.openBooking}</Button>}
            </div>
          </div>
        ) : (
          <div className="grid gap-6 p-6 md:grid-cols-[1fr_240px]">
            <div className="space-y-4">
              <Tabs
                value={kind}
                onChange={setKind}
                tabs={[
                  { id: "reservation", label: t.kindGuest },
                  { id: "owner_stay", label: t.kindOwner },
                  { id: "block", label: t.kindBlock },
                ]}
              />
              <label className="block text-sm">
                <span className="text-xs font-medium text-muted">{t.property}</span>
                <select value={pid} onChange={(e) => setPid(e.target.value)} className={input}>
                  {properties.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.checkIn}</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={input} /></label>
                <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.checkOut}</span><input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className={input} /></label>
              </div>
              {reservation && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.guestName}</span><input value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} placeholder={t.guestNamePh} className={input} /></label>
                    <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.guestCount}</span><input type="number" value={guests} onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))} min={1} max={p.maxGuests} className={input} /></label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.email}</span><input type="email" value={guest.email} onChange={(e) => setGuest({ ...guest, email: e.target.value })} placeholder={t.emailPh} className={input} /></label>
                    <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.phone}</span><input value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: e.target.value })} placeholder={t.phonePh} className={input} /></label>
                  </div>
                  <label className="block text-sm">
                    <span className="text-xs font-medium text-muted">{t.source}</span>
                    <select value={channel} onChange={(e) => setChannel(e.target.value as ChannelId)} className={input}>
                      <option value="direct">{t.sourceDirect}</option>
                      <option value="airbnb">Airbnb</option>
                      <option value="booking">Booking.com</option>
                      <option value="vrbo">Vrbo</option>
                      <option value="expedia">Expedia</option>
                      <option value="google">Google</option>
                    </select>
                  </label>
                </>
              )}
              <label className="block text-sm">
                <span className="text-xs font-medium text-muted">{t.note}</span>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={reservation ? t.notePhGuest : t.notePhBlock} className={input} />
              </label>
            </div>
            <div className="rounded-2xl bg-sand-50 p-4 ring-1 ring-sand-200">
              <Photo src={img(p.images[0], 500)} alt="" className="mb-3 h-28 w-full rounded-xl" />
              <p className="text-sm font-semibold">{p.name}</p>
              {quote ? (
                reservation ? (
                  <dl className="mt-3 space-y-1.5 text-sm">
                    <div className="flex justify-between"><dt className="text-muted">{t.nights(quote.nights)}</dt><dd>{kr(quote.accommodation)}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted">{t.cleaning}</dt><dd>{kr(quote.cleaningFee)}</dd></div>
                    {quote.extraGuestFee > 0 && <div className="flex justify-between"><dt className="text-muted">{t.extraGuests}</dt><dd>{kr(quote.extraGuestFee)}</dd></div>}
                    {quote.taxes > 0 && <div className="flex justify-between"><dt className="text-muted">{t.fees}</dt><dd>{kr(quote.taxes)}</dd></div>}
                    <div className="flex justify-between border-t border-sand-200 pt-1.5 font-semibold"><dt>{t.total}</dt><dd>{kr(quote.total)}</dd></div>
                  </dl>
                ) : (
                  <p className="mt-3 text-sm text-muted">{t.nightsBlocked(quote.nights)}</p>
                )
              ) : (
                <div className="mt-3 space-y-2"><div className="h-3 animate-pulse rounded bg-sand-200" /><div className="h-3 w-2/3 animate-pulse rounded bg-sand-200" /></div>
              )}
              {quote && !quote.available && quote.reason && <p className={clsx("mt-3 rounded-lg px-2.5 py-2 text-xs", blocked ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800")}>{quoteReasonText(quote.reason, locale)}</p>}
              {error && <p className="mt-3 rounded-lg bg-rose-50 px-2.5 py-2 text-xs text-rose-700">{error}</p>}
              <Button variant="primary" className="mt-4 w-full" disabled={!canSave} onClick={save}>
                <CreditCard className="h-4 w-4" />
                {saving ? t.saving : reservation ? t.create : t.blockDates}
              </Button>
              <p className="mt-2 text-center text-[11px] text-muted">{t.calendarNote}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function BookingsPage() {
  return (
    <Suspense>
      <BookingsInner />
    </Suspense>
  );
}
