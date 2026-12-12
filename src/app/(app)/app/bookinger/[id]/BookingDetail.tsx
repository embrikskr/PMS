"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { addDays } from "date-fns";
import {
  ArrowLeft,
  CalendarDays,
  CreditCard,
  KeyRound,
  Mail,
  MessageSquare,
  Phone,
  Receipt,
  Sparkles,
  Users,
  CheckCircle2,
  Circle,
  Send,
  X,
  Ban,
  Wallet,
  ExternalLink,
} from "lucide-react";
import { Avatar, Badge, Button, Card, CardHeader, Photo } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { d, kr, statusTone } from "@/lib/app/format";
import { useAi } from "@/lib/app/ai-client";
import { channelName, img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { CHANNEL_EXTRANET, cancellationRefund } from "@/lib/app/cancellation";
import type { CancellationPolicy } from "@/lib/payments/policies";

/** Svar fra /api/payments/cancellation: regelen for bookingen og hva serveren har regnet ut. */
type CancelInfo = {
  policy: CancellationPolicy & { lines: string[] };
  payment: { id: string; currency: string; daysBefore: number; pct: number; policyAmount: number; nonRefundable: number; maxRefundable: number; more: number } | null;
};
import { cancelBookingAction, sendMessageAction, updateBookingAction } from "../../actions";

export function BookingDetail({ id }: { id: string }) {
  const { guestFor, conversations, getBooking, getProperty, tasks, mode } = useData();
  const b = getBooking(id)!;
  const p = getProperty(b.propertyId);
  const g = guestFor(b);
  const convo = conversations.find((c) => c.bookingId === b.id);
  const related = tasks.filter((t) => t.bookingId === b.id);
  const summary = useAi("summary");

  useEffect(() => {
    void summary.run({
      booking: { ...b, channelName: channelName(b.channel), checkIn: b.checkIn.toISOString(), checkOut: b.checkOut.toISOString() },
      guest: g,
      messages: convo?.messages.map((m) => ({ from: m.from, text: m.text })) ?? [],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const payout = b.total - b.channelFee - b.taxes;
  // Ekte data: bare steg vi faktisk vet noe om. Demo viser hele den automatiske reisen.
  const timeline = [
    { label: "Booking mottatt", at: b.createdAt, done: true, demoOnly: false },
    { label: "Bekreftelse sendt automatisk", at: b.createdAt, done: true, demoOnly: true },
    { label: "Betaling mottatt", at: addDays(b.createdAt, 0), done: b.paid > 0, demoOnly: false },
    { label: "Dørkode generert og sendt", at: addDays(b.checkIn, -1), done: b.status === "innsjekket" || b.status === "fullført", demoOnly: true },
    { label: "Innsjekk", at: b.checkIn, done: b.status === "innsjekket" || b.status === "fullført", demoOnly: false },
    { label: "Utsjekk", at: b.checkOut, done: b.status === "fullført", demoOnly: false },
    { label: "Be om anmeldelse", at: addDays(b.checkOut, 1), done: b.status === "fullført", demoOnly: true },
  ].filter((t) => mode === "demo" || !t.demoOnly);

  return (
    <div>
      <Link href="/app/bookinger" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Bookinger
      </Link>

      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <Avatar name={g.name} color={g.avatar} size={56} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold text-fjord-900">{g.name}</h1>
              <Badge tone={statusTone[b.status]}>{b.status}</Badge>
              {g.tags.map((t) => <Badge key={t} tone="fjord">{t}</Badge>)}
            </div>
            <p className="mt-1 flex items-center gap-2 text-sm text-muted">
              <ChannelIcon channel={b.channel} size={18} /> {channelName(b.channel)} · {b.code} · Booket {d(b.createdAt, "d. MMM yyyy")}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={convo ? `/app/innboks?c=${convo.id}` : "/app/innboks"}><Button><MessageSquare className="h-4 w-4" />Melding</Button></Link>
          <BookingActions id={b.id} />
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card className="overflow-hidden">
            <div className="grid md:grid-cols-[260px_1fr]">
              <Photo src={img(p.images[0], 800)} alt={p.name} className="h-48 w-full md:h-full" />
              <div className="p-5">
                <Link href={`/app/eiendommer/${p.id}`} className="font-semibold hover:underline">{p.name}</Link>
                <p className="text-sm text-muted">{p.city}, {p.region}</p>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { l: "Innsjekk", v: d(b.checkIn, "EEE d. MMM"), s: `fra ${p.checkInTime}` },
                    { l: "Utsjekk", v: d(b.checkOut, "EEE d. MMM"), s: `innen ${p.checkOutTime}` },
                    { l: "Netter", v: String(b.nights), s: "" },
                    { l: "Gjester", v: `${b.adults + b.children}`, s: `${b.adults} voksne${b.children ? `, ${b.children} barn` : ""}` },
                  ].map((x) => (
                    <div key={x.l} className="rounded-xl bg-sand-50 p-3">
                      <p className="text-[11px] text-muted">{x.l}</p>
                      <p className="text-sm font-semibold first-letter:uppercase">{x.v}</p>
                      {x.s && <p className="text-[11px] text-muted">{x.s}</p>}
                    </div>
                  ))}
                </div>
                {mode === "demo" && p.lockType && <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-fjord-50 p-3 text-sm">
                  <KeyRound className="h-4 w-4 text-fjord-600" />
                  <span className="text-fjord-900">{p.lockType} · kode <b className="tabular-nums">{(4000 + Number(b.id.slice(1)) * 7).toString().slice(-4)}#</b></span>
                  <span className="text-xs text-fjord-700/80">Gyldig {d(b.checkIn)} kl {p.checkInTime} – {d(b.checkOut)} kl {p.checkOutTime}</span>
                </div>}
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Oppsummering" icon={<Sparkles className="h-4 w-4 text-fjord-500" />} />
            <div className="px-5 pb-5 text-sm leading-relaxed text-ink/85">
              {summary.loading ? (
                <div className="space-y-2"><div className="h-3 w-full animate-pulse rounded bg-sand-200" /><div className="h-3 w-4/5 animate-pulse rounded bg-sand-200" /></div>
              ) : summary.result?.source === "unavailable" ? (
                <p className="text-muted">{summary.result.error ?? "Fikk ikke laget oppsummering."}</p>
              ) : (
                <>
                  {summary.result?.source === "demo" && <Badge tone="neutral" className="mb-2">Eksempel</Badge>}
                  <p>{summary.result?.text}</p>
                </>
              )}
              {b.notes && <p className="mt-3 rounded-xl bg-sol-50 p-3 text-sol-600">Notat fra gjesten: {b.notes}</p>}
            </div>
          </Card>

          <Card>
            <CardHeader title="Gjestereisen" />
            <ol className="px-5 pb-5">
              {timeline.map((t, i) => (
                <li key={i} className="flex gap-3 pb-4 last:pb-0">
                  <div className="flex flex-col items-center">
                    {t.done ? <CheckCircle2 className="h-5 w-5 text-emerald-500" /> : <Circle className="h-5 w-5 text-sand-300" />}
                    {i < timeline.length - 1 && <span className="mt-1 w-px flex-1 bg-sand-200" />}
                  </div>
                  <div className="-mt-0.5">
                    <p className={t.done ? "text-sm font-medium" : "text-sm text-muted"}>{t.label}</p>
                    <p className="text-xs text-muted">{d(t.at, "EEE d. MMM")}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          {related.length > 0 && (
            <Card>
              <CardHeader title="Oppgaver" />
              <ul className="px-5 pb-5 space-y-2">
                {related.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 rounded-xl bg-sand-50 p-3 text-sm">
                    <Badge tone="fjord">{t.type}</Badge>
                    <span className="flex-1">{t.title}</span>
                    <span className="text-xs text-muted">{t.assignee} · {d(t.due)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Betaling" icon={<Receipt className="h-4 w-4 text-fjord-500" />} />
            <dl className="space-y-2 px-5 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Overnatting ({b.nights} netter)</dt><dd className="tabular-nums">{kr(b.accommodation)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Rengjøring</dt><dd className="tabular-nums">{kr(b.cleaningFee)}</dd></div>
              {b.taxes > 0 && <div className="flex justify-between"><dt className="text-muted">Moms og avgifter</dt><dd className="tabular-nums">{kr(b.taxes)}</dd></div>}
              <div className="flex justify-between border-t border-sand-200 pt-2 font-semibold"><dt>Gjesten betaler</dt><dd className="tabular-nums">{kr(b.total)}</dd></div>
              <div className="flex justify-between text-rose-600"><dt>Provisjon {channelName(b.channel)}</dt><dd className="tabular-nums">−{kr(b.channelFee)}</dd></div>
              <div className="flex justify-between rounded-xl bg-emerald-50 p-2 font-semibold text-emerald-800"><dt>Din utbetaling</dt><dd className="tabular-nums">{kr(payout)}</dd></div>
            </dl>
            <div className="p-5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">Innbetalt</span>
                <span className="font-medium">{kr(b.paid)} av {kr(b.total)}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-sand-200"><div className="h-2 rounded-full bg-emerald-500" style={{ width: `${(b.paid / b.total) * 100}%` }} /></div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Gjest" icon={<Users className="h-4 w-4 text-fjord-500" />} action={<Link href={`/app/gjester?g=${g.id}`} className="text-xs font-medium text-fjord-600 hover:underline">Profil</Link>} />
            <ul className="space-y-2.5 px-5 pb-5 text-sm">
              <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-muted" />{g.email}</li>
              <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-muted" />{g.phone}</li>
              <li className="flex items-center gap-2"><span className="w-4 text-center">{g.flag}</span>{g.country} · snakker {g.language.toUpperCase()}</li>
              <li className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-muted" />{g.stays} opphold · {kr(g.totalSpent)} totalt</li>
            </ul>
          </Card>

          {convo && (
            <Card>
              <CardHeader title="Siste melding" icon={<MessageSquare className="h-4 w-4 text-fjord-500" />} />
              <div className="px-5 pb-5">
                <p className="rounded-2xl rounded-bl-md bg-sand-50 p-3 text-sm ring-1 ring-sand-200">{convo.messages[convo.messages.length - 1].translated ?? convo.messages[convo.messages.length - 1].text}</p>
                <Link href={`/app/innboks?c=${convo.id}`}><Button size="sm" className="mt-3"><Send className="h-3.5 w-3.5" />Svar i innboksen</Button></Link>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Endre datoer, avbestille, registrere betaling og sende betalingslenke.
 * Kanalbookinger (Airbnb, Booking.com, Vrbo, Expedia) endres i kanalen, ikke her.
 */
function BookingActions({ id }: { id: string }) {
  const { getBooking, getProperty, guestFor, mode, conversations, today } = useData();
  const b = getBooking(id)!;
  const p = getProperty(b.propertyId);
  const convo = conversations.find((c) => c.bookingId === b.id);
  const [open, setOpen] = useState<null | "datoer" | "avbestill">(null);
  const [checkIn, setCheckIn] = useState(b.checkIn.toISOString().slice(0, 10));
  const [checkOut, setCheckOut] = useState(b.checkOut.toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string; href?: string } | null>(null);
  const cancelled = b.status === "avbestilt";
  const due = Math.max(0, b.total - b.paid);

  async function run(fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) {
    setBusy(true);
    setMsg(null);
    const r = await fn();
    setBusy(false);
    if (r.ok) {
      setOpen(null);
      setMsg({ tone: "ok", text: ok });
    } else setMsg({ tone: "err", text: r.error ?? "Noe gikk galt" });
  }

  async function paymentLink() {
    setBusy(true);
    setMsg(null);
    const g = guestFor(b);
    const ore = (n: number) => Math.round(n * 100);
    const lines = [
      { kind: "accommodation", description: `${b.nights} netter`, amount: ore(b.accommodation) },
      ...(b.cleaningFee ? [{ kind: "cleaning", description: "Sluttrengjøring", amount: ore(b.cleaningFee) }] : []),
    ];
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        bookingId: mode === "live" ? b.id : null,
        propertyId: mode === "live" ? b.propertyId : null,
        guest: { name: g.name, email: g.email || undefined, phone: g.phone || undefined },
        stay: { propertyName: p.name, checkIn: b.checkIn.toISOString().slice(0, 10), checkOut: b.checkOut.toISOString().slice(0, 10), nights: b.nights, guests: b.adults + b.children, imageUrl: img(p.images[0], 800) },
        lines,
        description: `Booking ${b.code}`,
      }),
    }).catch(() => null);
    setBusy(false);
    const data = (await res?.json().catch(() => null)) as { url?: string; error?: string } | null;
    if (res?.ok && data?.url) {
      await navigator.clipboard?.writeText(data.url).catch(() => undefined);
      setMsg({ tone: "ok", text: "Betalingslenke laget og kopiert. Send den til gjesten, eller åpne den her:", href: data.url });
    } else setMsg({ tone: "err", text: data?.error ?? "Kunne ikke lage betalingslenke" });
  }

  const input = "mt-1 h-10 w-full rounded-xl bg-white px-3 ring-1 ring-sand-300";

  // Kanalbookinger eies av kanalen. Endring og avbestilling gjøres der og synkes tilbake hit.
  const extranet = CHANNEL_EXTRANET[b.channel];
  const ch = channelName(b.channel);

  // Direktebooking: regelen som gjelder for bookingen hentes fra serveren. Er bookingen betalt med
  // kort her, regner serveren ut refusjonen (i øre). Ellers vises regelen mot innbetalt beløp.
  const [info, setInfo] = useState<CancelInfo | null>(null);
  useEffect(() => {
    if (open !== "avbestill") return;
    let alive = true;
    const q = new URLSearchParams({ bookingId: b.id, propertyId: b.propertyId });
    fetch(`/api/payments/cancellation?${q}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: CancelInfo | null) => {
        if (!alive || !data) return;
        setInfo(data);
        setRefundAmount(data.payment ? data.payment.policyAmount / 100 : cancellationRefund({ paid: b.paid, checkIn: b.checkIn, today, policy: data.policy }).amount);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, b.id]);
  const local = cancellationRefund({ paid: b.paid, checkIn: b.checkIn, today, policy: info?.policy });
  const refund = info?.payment
    ? { daysBefore: info.payment.daysBefore, pct: info.payment.pct, amount: info.payment.policyAmount / 100 }
    : local;
  const maxRefund = info?.payment ? info.payment.maxRefundable / 100 : b.paid;
  const [refundAmount, setRefundAmount] = useState(refund.amount);
  const [notify, setNotify] = useState(true);
  const g = guestFor(b);
  const first = g.name.split(" ")[0];
  const newNights = Math.max(0, Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000));
  const perNight = b.nights ? b.accommodation / b.nights : 0;
  const newTotal = Math.round(perNight * newNights) + (b.cleaningFee ?? 0);
  const diff = newTotal - b.total;
  const cancelText = `Hei ${first}! Bookingen din på ${p.name} (${d(b.checkIn, "d. MMM")}–${d(b.checkOut, "d. MMM")}) er avbestilt.${refundAmount > 0 && info?.payment ? ` Du får ${kr(refundAmount)} tilbake på kortet i løpet av 5–10 dager.` : ""}`;
  const changeText = `Hei ${first}! Oppholdet ditt på ${p.name} er flyttet til ${checkIn.split("-").reverse().slice(0, 2).join(".")}–${checkOut.split("-").reverse().slice(0, 2).join(".")}.${diff > 0 ? ` Ny pris er ${kr(newTotal)}, og du får en betalingslenke for mellomlegget på ${kr(diff)}.` : diff < 0 ? ` Ny pris er ${kr(newTotal)}, og vi refunderer ${kr(-diff)}.` : ""}`;

  async function notifyGuest(text: string) {
    if (!notify || !convo) return;
    await sendMessageAction(convo.id, text);
  }

  /** Avbestilling: serveren regner ut refusjonen etter regelen. Et annet beløp sendes eksplisitt. */
  async function refundCancellation(): Promise<string | null> {
    if (!info?.payment) return refundAmount > 0 ? "Bookingen er ikke betalt med kort her, så refusjonen må du gjøre selv." : null;
    const changed = Math.round(refundAmount * 100) !== info.payment.policyAmount;
    const res = await fetch("/api/payments/cancellation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ bookingId: b.id, reason: reason || undefined, ...(changed ? { overrideAmount: Math.round(refundAmount * 100) } : {}) }),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { refunded?: number; error?: string } | null;
    if (!res?.ok) return data?.error ?? "Refusjonen feilet. Prøv igjen under Betalinger.";
    return data?.refunded ? `${kr(data.refunded / 100)} er refundert til gjesten.` : null;
  }

  /** Datoendring med lavere pris: verten refunderer et eksplisitt beløp. */
  async function refundDifference(amount: number): Promise<string | null> {
    if (amount <= 0) return null;
    const q = new URLSearchParams({ bookingId: b.id, propertyId: b.propertyId });
    const found = (await fetch(`/api/payments/cancellation?${q}`).then((r) => (r.ok ? r.json() : null)).catch(() => null)) as CancelInfo | null;
    if (!found?.payment) return "Bookingen er ikke betalt med kort her, så refusjonen må du gjøre selv.";
    const res = await fetch(`/api/payments/${found.payment.id}/refund`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ overrideAmount: Math.min(Math.round(amount * 100), found.payment.maxRefundable), reason: "Endrede datoer" }),
    }).catch(() => null);
    return res?.ok ? `${kr(amount)} er refundert til gjesten.` : "Refusjonen feilet. Prøv igjen under Betalinger.";
  }

  async function confirmCancel() {
    setBusy(true);
    setMsg(null);
    const r = await cancelBookingAction(b.id, reason || undefined);
    if (!r.ok) {
      setBusy(false);
      setMsg({ tone: "err", text: r.error ?? "Noe gikk galt" });
      return;
    }
    const refundNote = await refundCancellation();
    await notifyGuest(cancelText);
    setBusy(false);
    setOpen(null);
    setMsg({ tone: "ok", text: ["Bookingen er avbestilt.", refundNote, notify && convo ? "Gjesten har fått beskjed." : null].filter(Boolean).join(" ") });
  }

  async function confirmChange() {
    setBusy(true);
    setMsg(null);
    const r = await updateBookingAction(b.id, { checkIn, checkOut });
    if (!r.ok) {
      setBusy(false);
      setMsg({ tone: "err", text: r.error ?? "Noe gikk galt" });
      return;
    }
    const refundNote = diff < 0 ? await refundDifference(Math.min(-diff, b.paid)) : null;
    await notifyGuest(changeText);
    setBusy(false);
    setOpen(null);
    setMsg({ tone: "ok", text: ["Datoene er endret.", refundNote, diff > 0 ? "Send betalingslenke for mellomlegget." : null, notify && convo ? "Gjesten har fått beskjed." : null].filter(Boolean).join(" ") });
  }

  // Avsluttede opphold kan ikke endres eller avbestilles.
  const over = b.checkOut <= today;
  if (over && !cancelled) return due > 0 ? <Button variant="primary" disabled={busy} onClick={paymentLink}><CreditCard className="h-4 w-4" />Send betalingslenke</Button> : null;

  if (extranet && !cancelled) {
    return (
      <>
        <a href={extranet} target="_blank" rel="noreferrer"><Button><ExternalLink className="h-4 w-4" />Endre i {ch}</Button></a>
        <a href={extranet} target="_blank" rel="noreferrer"><Button><Ban className="h-4 w-4" />Avbestill i {ch}</Button></a>
        <p className="w-full text-right text-xs text-muted">Bookingen tilhører {ch}. Endringer gjør du der, så oppdateres de her automatisk.</p>
      </>
    );
  }

  return (
    <>
      {!cancelled && (
        <>
          <Button onClick={() => setOpen("datoer")}><CalendarDays className="h-4 w-4" />Endre datoer</Button>
          {due > 0 && <Button disabled={busy} onClick={() => run(() => updateBookingAction(b.id, { paid: b.total }), "Registrert som betalt.")}><Wallet className="h-4 w-4" />Marker betalt</Button>}
          <Button onClick={() => { setInfo(null); setRefundAmount(local.amount); setOpen("avbestill"); }}><Ban className="h-4 w-4" />Avbestill</Button>
          {due > 0 && <Button variant="primary" disabled={busy} onClick={paymentLink}><CreditCard className="h-4 w-4" />Send betalingslenke</Button>}
        </>
      )}
      {msg && (
        <p className={msg.tone === "ok" ? "w-full rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800" : "w-full rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700"}>
          {msg.text} {msg.href && <a href={msg.href} target="_blank" rel="noreferrer" className="font-medium underline">{msg.href}</a>}
        </p>
      )}
      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-fjord-950/40 p-4 backdrop-blur-sm" onClick={() => setOpen(null)}>
          <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-sand-200 px-6 py-4">
              <h2 className="font-display text-lg font-semibold">{open === "datoer" ? "Endre datoer" : "Avbestill booking"}</h2>
              <button onClick={() => setOpen(null)} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label="Lukk"><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-4 p-6 text-sm">
              {open === "datoer" ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block"><span className="text-xs font-medium text-muted">Innsjekk</span><input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className={input} /></label>
                    <label className="block"><span className="text-xs font-medium text-muted">Utsjekk</span><input type="date" value={checkOut} min={checkIn} onChange={(e) => setCheckOut(e.target.value)} className={input} /></label>
                  </div>
                  <dl className="space-y-1.5 rounded-2xl bg-sand-50 p-4 ring-1 ring-sand-200">
                    <div className="flex justify-between"><dt className="text-muted">Før</dt><dd>{b.nights} netter · {kr(b.total)}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted">Etter</dt><dd>{newNights} netter · {kr(newTotal)}</dd></div>
                    <div className="flex justify-between border-t border-sand-200 pt-1.5 font-medium">
                      <dt>{diff > 0 ? "Gjesten betaler mellomlegg" : diff < 0 ? "Refunderes til gjesten" : "Ingen prisendring"}</dt>
                      <dd>{diff ? kr(Math.abs(diff)) : ""}</dd>
                    </div>
                  </dl>
                  <p className="text-xs text-muted">Kalenderen oppdateres på alle kanaler. Sjekk at de nye datoene er ledige før du lagrer.</p>
                </>
              ) : (
                <>
                  <div className="rounded-2xl bg-sand-50 p-4 ring-1 ring-sand-200">
                    {info ? (
                      <>
                        <p className="font-medium">Avbestillingsregel: {info.policy.name}</p>
                        <ul className="mt-1 space-y-0.5 text-xs text-muted">
                          {info.policy.lines.map((l) => <li key={l}>{l}</li>)}
                        </ul>
                        <p className="mt-3 text-xs">
                          {refund.daysBefore > 0 ? `${refund.daysBefore} dager til innsjekk` : "Oppholdet har startet, og det"} gir <b>{refund.pct} % refusjon</b>: {kr(refund.amount)}.
                          {info.payment && info.payment.nonRefundable > 0 && ` Skadegebyret på ${kr(info.payment.nonRefundable / 100)} refunderes ikke.`}
                        </p>
                        {!info.payment && b.paid > 0 && <p className="mt-2 text-xs text-sol-600">Bookingen er ikke betalt med kort her. Beløpet under er det regelen gir, men selve refusjonen må du gjøre selv.</p>}
                        {info.payment && info.payment.more > 0 && <p className="mt-2 text-xs text-sol-600">Bookingen har flere betalinger. Regelen brukes på hver av dem; et eget beløp setter du under Betalinger.</p>}
                      </>
                    ) : (
                      <p className="text-xs text-muted">Henter avbestillingsregelen …</p>
                    )}
                  </div>
                  <label className="block">
                    <span className="text-xs font-medium text-muted">Refunder til gjesten</span>
                    <div className="mt-1 flex items-center gap-2">
                      <input type="number" min={0} max={maxRefund} value={refundAmount} disabled={!!info?.payment && info.payment.more > 0} onChange={(e) => setRefundAmount(Math.max(0, Math.min(maxRefund, Number(e.target.value) || 0)))} className="h-10 w-40 rounded-xl bg-white px-3 ring-1 ring-sand-300" />
                      <span className="text-xs text-muted">kr{info?.payment ? ", tilbake til kortet" : ""}. Regelen gir {kr(refund.amount)}; du kan velge et annet beløp.</span>
                    </div>
                  </label>
                  <label className="block"><span className="text-xs font-medium text-muted">Årsak (intern, valgfritt)</span><input value={reason} onChange={(e) => setReason(e.target.value)} className={input} /></label>
                  <p className="text-xs text-muted">Datoene blir ledige igjen på alle kanaler, og vasken som er lagt inn blir fjernet.</p>
                </>
              )}
              <label className="flex items-start gap-2 rounded-2xl p-3 ring-1 ring-sand-200">
                <input type="checkbox" checked={notify && !!convo} disabled={!convo} onChange={(e) => setNotify(e.target.checked)} className="mt-0.5" />
                <span>
                  <span className="font-medium">Send beskjed til gjesten</span>
                  <span className="mt-0.5 block text-xs text-muted">{convo ? (open === "datoer" ? changeText : cancelText) : "Ingen samtale med gjesten ennå."}</span>
                </span>
              </label>
              {msg?.tone === "err" && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{msg.text}</p>}
              <div className="flex justify-end gap-2">
                <Button onClick={() => setOpen(null)}>Tilbake</Button>
                {open === "datoer" ? (
                  <Button variant="primary" disabled={busy || checkOut <= checkIn} onClick={confirmChange}>{busy ? "Lagrer …" : "Bekreft endring"}</Button>
                ) : (
                  <Button variant="primary" className="bg-rose-600 hover:bg-rose-700" disabled={busy || !info} onClick={confirmCancel}>
                    {busy ? "Avbestiller …" : refundAmount > 0 && info?.payment ? `Avbestill og refunder ${kr(refundAmount)}` : info?.payment || b.paid === 0 ? "Avbestill uten refusjon" : "Avbestill"}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
