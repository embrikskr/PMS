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
import { ChannelIcon, useChannelName } from "@/components/app/ChannelIcon";
import { d, kr, statusTone } from "@/lib/app/format";
import { useAi } from "@/lib/app/ai-client";
import { img } from "@/lib/app/data";
import { useAppT } from "@/components/app/AppI18n";
import { bookingsText, channelLabel } from "@/i18n/messages/app/bookings";
import { currencyUnit, dateFmt } from "../../kalender/fmt";
import { useData } from "@/lib/app/store";
import { CHANNEL_EXTRANET, cancellationRefund } from "@/lib/app/cancellation";
import type { CancellationPolicy } from "@/lib/payments/policies";

/** Svar fra /api/payments/cancellation: regelen for bookingen og hva serveren har regnet ut. */
type CancelInfo = {
  policy: CancellationPolicy & { lines: string[] };
  payment: { id: string; currency: string; daysBefore: number; pct: number; policyAmount: number; nonRefundable: number; maxRefundable: number; more: number } | null;
  /** Kan innlogget bruker refundere selv? false for medarbeidere uten betalingstilgang. */
  canRefund?: boolean;
};
import { cancelBookingAction, sendMessageAction, updateBookingAction } from "../../actions";

export function BookingDetail({ id }: { id: string }) {
  const { guestFor, conversations, getBooking, getProperty, tasks, mode } = useData();
  const { locale } = useAppT();
  const t = bookingsText[locale];
  const df = dateFmt[locale];
  const channelName = useChannelName();
  const b = getBooking(id)!;
  const p = getProperty(b.propertyId);
  const g = guestFor(b);
  const convo = conversations.find((c) => c.bookingId === b.id);
  const related = tasks.filter((t) => t.bookingId === b.id);
  const summary = useAi("summary");
  // Fra kalendersynk: bare datoer, ingen gjest, pris eller meldinger. Vis det som finnes og si hvor resten er.
  const fromCalendar = b.source === "ical" && !b.guestId;
  const chName = channelLabel(b.channel, locale);
  const calendarUrl = fromCalendar ? /https:\/\/\S+/.exec(b.notes ?? "")?.[0] : undefined;
  const phoneEnds = fromCalendar ? /slutter på (\d{4})/.exec(b.notes ?? "")?.[1] : undefined;

  useEffect(() => {
    if (fromCalendar) return;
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
    { label: t.timeline.received, at: b.createdAt, done: true, demoOnly: false },
    { label: t.timeline.confirmationSent, at: b.createdAt, done: true, demoOnly: true },
    ...(fromCalendar ? [] : [{ label: t.timeline.paymentReceived, at: addDays(b.createdAt, 0), done: b.paid > 0, demoOnly: false }]),
    { label: t.timeline.codeSent, at: addDays(b.checkIn, -1), done: b.status === "innsjekket" || b.status === "fullført", demoOnly: true },
    { label: t.timeline.checkIn, at: b.checkIn, done: b.status === "innsjekket" || b.status === "fullført", demoOnly: false },
    { label: t.timeline.checkOut, at: b.checkOut, done: b.status === "fullført", demoOnly: false },
    { label: t.timeline.askReview, at: addDays(b.checkOut, 1), done: b.status === "fullført", demoOnly: true },
  ].filter((x) => mode === "demo" || !x.demoOnly);

  return (
    <div>
      <Link href="/app/bookinger" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> {t.title}
      </Link>

      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <Avatar name={g.name} color={g.avatar} size={56} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold text-fjord-900">{g.name}</h1>
              <Badge tone={statusTone[b.status]}>{t.status[b.status]}</Badge>
              {g.tags.map((tag) => <Badge key={tag} tone="fjord">{tag}</Badge>)}
            </div>
            <p className="mt-1 flex items-center gap-2 text-sm text-muted">
              <ChannelIcon channel={b.channel} size={18} /> {channelLabel(b.channel, locale)} · {b.code} · {t.booked(d(b.createdAt, df.dmy))}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!fromCalendar && <Link href={convo ? `/app/innboks?c=${convo.id}` : "/app/innboks"}><Button><MessageSquare className="h-4 w-4" />{t.message}</Button></Link>}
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
                    { l: t.checkIn, v: d(b.checkIn, df.wdm), s: t.checkInFrom(p.checkInTime) },
                    { l: t.checkOut, v: d(b.checkOut, df.wdm), s: t.checkOutBy(p.checkOutTime) },
                    { l: t.nightsLabel, v: String(b.nights), s: "" },
                    { l: t.guestsLabel, v: `${b.adults + b.children}`, s: t.adults(b.adults, b.children) },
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
                  <span className="text-fjord-900">{p.lockType} · {t.lockCode} <b className="tabular-nums">{(4000 + Number(b.id.slice(1)) * 7).toString().slice(-4)}#</b></span>
                  <span className="text-xs text-fjord-700/80">{t.validRange(d(b.checkIn, df.dm), p.checkInTime, d(b.checkOut, df.dm), p.checkOutTime)}</span>
                </div>}
              </div>
            </div>
          </Card>

          {fromCalendar ? (
            <Card>
              <CardHeader title={t.calendarTitle(chName)} icon={<ChannelIcon channel={b.channel} size={18} />} />
              <div className="space-y-2 px-5 pb-5 text-sm text-ink/85">
                <p>{t.calendarBody(chName)}</p>
                {phoneEnds && <p className="flex items-center gap-2 text-muted"><Phone className="h-4 w-4" />{t.phoneEnds(phoneEnds)}</p>}
                {calendarUrl && <a href={calendarUrl} target="_blank" rel="noopener noreferrer" className="inline-block font-medium text-fjord-600 hover:underline">{t.openAtChannel(chName)}</a>}
              </div>
            </Card>
          ) : (
          <Card>
            <CardHeader title={t.summaryTitle} icon={<Sparkles className="h-4 w-4 text-fjord-500" />} />
            <div className="px-5 pb-5 text-sm leading-relaxed text-ink/85">
              {summary.loading ? (
                <div className="space-y-2"><div className="h-3 w-full animate-pulse rounded bg-sand-200" /><div className="h-3 w-4/5 animate-pulse rounded bg-sand-200" /></div>
              ) : summary.result?.source === "unavailable" ? (
                <p className="text-muted">{summary.result.error ?? t.summaryFailed}</p>
              ) : (
                <>
                  {summary.result?.source === "demo" && <Badge tone="neutral" className="mb-2">{t.example}</Badge>}
                  <p>{summary.result?.text}</p>
                </>
              )}
              {b.notes && <p className="mt-3 rounded-xl bg-sol-50 p-3 text-sol-600">{t.guestNote(b.notes)}</p>}
            </div>
          </Card>
          )}

          <Card>
            <CardHeader title={t.journey} />
            <ol className="px-5 pb-5">
              {timeline.map((step, i) => (
                <li key={i} className="flex gap-3 pb-4 last:pb-0">
                  <div className="flex flex-col items-center">
                    {step.done ? <CheckCircle2 className="h-5 w-5 text-emerald-500" /> : <Circle className="h-5 w-5 text-sand-300" />}
                    {i < timeline.length - 1 && <span className="mt-1 w-px flex-1 bg-sand-200" />}
                  </div>
                  <div className="-mt-0.5">
                    <p className={step.done ? "text-sm font-medium" : "text-sm text-muted"}>{step.label}</p>
                    <p className="text-xs text-muted">{d(step.at, df.wdm)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          {related.length > 0 && (
            <Card>
              <CardHeader title={t.tasks} />
              <ul className="px-5 pb-5 space-y-2">
                {related.map((task) => (
                  <li key={task.id} className="flex items-center gap-3 rounded-xl bg-sand-50 p-3 text-sm">
                    <Badge tone="fjord">{t.taskType[task.type] ?? task.type}</Badge>
                    <span className="flex-1">{task.title}</span>
                    <span className="text-xs text-muted">{task.assignee} · {d(task.due, df.dm)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title={t.payment} icon={<Receipt className="h-4 w-4 text-fjord-500" />} />
            {fromCalendar && b.total === 0 ? (
              <p className="px-5 pb-5 text-sm text-muted">{t.amountAtChannel(chName)}</p>
            ) : (<>
            <dl className="space-y-2 px-5 text-sm">
              <div className="flex justify-between"><dt className="text-muted">{t.accommodation(b.nights)}</dt><dd className="tabular-nums">{kr(b.accommodation)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">{t.cleaning}</dt><dd className="tabular-nums">{kr(b.cleaningFee)}</dd></div>
              {b.taxes > 0 && <div className="flex justify-between"><dt className="text-muted">{t.vat}</dt><dd className="tabular-nums">{kr(b.taxes)}</dd></div>}
              <div className="flex justify-between border-t border-sand-200 pt-2 font-semibold"><dt>{t.guestPays}</dt><dd className="tabular-nums">{kr(b.total)}</dd></div>
              <div className="flex justify-between text-rose-600"><dt>{t.commission(channelLabel(b.channel, locale))}</dt><dd className="tabular-nums">−{kr(b.channelFee)}</dd></div>
              <div className="flex justify-between rounded-xl bg-emerald-50 p-2 font-semibold text-emerald-800"><dt>{t.payout}</dt><dd className="tabular-nums">{kr(payout)}</dd></div>
            </dl>
            <div className="p-5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">{t.paidIn}</span>
                <span className="font-medium">{t.paidOf(kr(b.paid), kr(b.total))}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-sand-200"><div className="h-2 rounded-full bg-emerald-500" style={{ width: `${b.total > 0 ? (b.paid / b.total) * 100 : 0}%` }} /></div>
            </div>
            </>)}
          </Card>

          {b.guestId && <Card>
            <CardHeader title={t.guest} icon={<Users className="h-4 w-4 text-fjord-500" />} action={<Link href={`/app/gjester?g=${g.id}`} className="text-xs font-medium text-fjord-600 hover:underline">{t.profile}</Link>} />
            <ul className="space-y-2.5 px-5 pb-5 text-sm">
              <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-muted" />{g.email}</li>
              <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-muted" />{g.phone}</li>
              <li className="flex items-center gap-2"><span className="w-4 text-center">{g.flag}</span>{t.speaks(g.country, g.language.toUpperCase())}</li>
              <li className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-muted" />{t.staysTotal(g.stays, kr(g.totalSpent))}</li>
            </ul>
          </Card>}

          {convo && (
            <Card>
              <CardHeader title={t.lastMessage} icon={<MessageSquare className="h-4 w-4 text-fjord-500" />} />
              <div className="px-5 pb-5">
                <p className="rounded-2xl rounded-bl-md bg-sand-50 p-3 text-sm ring-1 ring-sand-200">{convo.messages[convo.messages.length - 1].translated ?? convo.messages[convo.messages.length - 1].text}</p>
                <Link href={`/app/innboks?c=${convo.id}`}><Button size="sm" className="mt-3"><Send className="h-3.5 w-3.5" />{t.replyInInbox}</Button></Link>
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
  const { locale } = useAppT();
  const t = bookingsText[locale];
  const df = dateFmt[locale];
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
    } else setMsg({ tone: "err", text: r.error ?? t.somethingWrong });
  }

  async function paymentLink() {
    setBusy(true);
    setMsg(null);
    const g = guestFor(b);
    const ore = (n: number) => Math.round(n * 100);
    const lines = [
      { kind: "accommodation", description: t.nights(b.nights), amount: ore(b.accommodation) },
      ...(b.cleaningFee ? [{ kind: "cleaning", description: t.finalCleaning, amount: ore(b.cleaningFee) }] : []),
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
        description: t.bookingRef(b.code),
      }),
    }).catch(() => null);
    setBusy(false);
    const data = (await res?.json().catch(() => null)) as { url?: string; error?: string } | null;
    if (res?.ok && data?.url) {
      await navigator.clipboard?.writeText(data.url).catch(() => undefined);
      setMsg({ tone: "ok", text: t.linkCreated, href: data.url });
    } else setMsg({ tone: "err", text: data?.error ?? t.linkFailed });
  }

  const input = "mt-1 h-10 w-full rounded-xl bg-white px-3 ring-1 ring-sand-300";

  // Kanalbookinger eies av kanalen. Endring og avbestilling gjøres der og synkes tilbake hit.
  const extranet = CHANNEL_EXTRANET[b.channel];
  const ch = channelLabel(b.channel, locale);

  // Direktebooking: regelen som gjelder for bookingen hentes fra serveren. Er bookingen betalt med
  // kort her, regner serveren ut refusjonen (i øre). Ellers vises regelen mot innbetalt beløp.
  const [info, setInfo] = useState<CancelInfo | null>(null);
  // false = innlogget bruker har ikke innsyn i betalinger (medarbeider): refusjon må gjøres av eier/administrator.
  const [paymentAccess, setPaymentAccess] = useState<boolean | null>(null);
  useEffect(() => {
    if (open !== "avbestill") return;
    let alive = true;
    const q = new URLSearchParams({ bookingId: b.id, propertyId: b.propertyId, lang: locale });
    fetch(`/api/payments/cancellation?${q}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: CancelInfo | null) => {
        if (!alive || !data) return;
        setInfo(data);
        setRefundAmount(data.payment ? data.payment.policyAmount / 100 : cancellationRefund({ paid: b.paid, checkIn: b.checkIn, today, policy: data.policy }).amount);
        // Uten betaling i svaret: enten er bookingen ikke betalt med kort her, eller så har brukeren ikke tilgang (canRefund).
        if (!data.payment && b.paid > 0) setPaymentAccess(data.canRefund !== false);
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
  const cancelText = t.cancelMsg(first, p.name, d(b.checkIn, df.dm), d(b.checkOut, df.dm), refundAmount > 0 && info?.payment ? kr(refundAmount) : null);
  const shortDate = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? d(new Date(`${iso}T12:00:00`), df.numericShort) : iso);
  const changeText = t.changeMsg(first, p.name, shortDate(checkIn), shortDate(checkOut), kr(newTotal), diff > 0 ? kr(diff) : null, diff < 0 ? kr(-diff) : null);

  async function notifyGuest(text: string) {
    if (!notify || !convo) return;
    await sendMessageAction(convo.id, text);
  }

  /** Avbestilling: serveren regner ut refusjonen etter regelen. Et annet beløp sendes eksplisitt. */
  async function refundCancellation(): Promise<string | null> {
    if (!info?.payment) return refundAmount > 0 ? (paymentAccess === false ? t.refundNeedsManager : t.notPaidByCard) : null;
    const changed = Math.round(refundAmount * 100) !== info.payment.policyAmount;
    const res = await fetch("/api/payments/cancellation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ bookingId: b.id, reason: reason || undefined, ...(changed ? { overrideAmount: Math.round(refundAmount * 100) } : {}) }),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { refunded?: number; error?: string } | null;
    // 403: medarbeider uten betalingstilgang. Bookingen er avbestilt, men pengene må eier/administrator sende tilbake.
    if (res?.status === 403) return t.refundNeedsManager;
    if (!res?.ok) return data?.error ?? t.refundFailed;
    return data?.refunded ? t.refunded(kr(data.refunded / 100)) : null;
  }

  /** Datoendring med lavere pris: verten refunderer et eksplisitt beløp. */
  async function refundDifference(amount: number): Promise<string | null> {
    if (amount <= 0) return null;
    const q = new URLSearchParams({ bookingId: b.id, propertyId: b.propertyId });
    const found = (await fetch(`/api/payments/cancellation?${q}`).then((r) => (r.ok ? r.json() : null)).catch(() => null)) as CancelInfo | null;
    if (!found?.payment) return found?.canRefund === false ? t.refundNeedsManager : t.notPaidByCard;
    const res = await fetch(`/api/payments/${found.payment.id}/refund`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ overrideAmount: Math.min(Math.round(amount * 100), found.payment.maxRefundable), reason: t.refundReasonDates }),
    }).catch(() => null);
    if (res?.status === 403) return t.refundNeedsManager;
    return res?.ok ? t.refunded(kr(amount)) : t.refundFailed;
  }

  async function confirmCancel() {
    setBusy(true);
    setMsg(null);
    const r = await cancelBookingAction(b.id, reason || undefined);
    if (!r.ok) {
      setBusy(false);
      setMsg({ tone: "err", text: r.error ?? t.somethingWrong });
      return;
    }
    const refundNote = await refundCancellation();
    await notifyGuest(cancelText);
    setBusy(false);
    setOpen(null);
    setMsg({ tone: "ok", text: [t.cancelledDone, refundNote, notify && convo ? t.guestNotified : null].filter(Boolean).join(" ") });
  }

  async function confirmChange() {
    setBusy(true);
    setMsg(null);
    const r = await updateBookingAction(b.id, { checkIn, checkOut });
    if (!r.ok) {
      setBusy(false);
      setMsg({ tone: "err", text: r.error ?? t.somethingWrong });
      return;
    }
    const refundNote = diff < 0 ? await refundDifference(Math.min(-diff, b.paid)) : null;
    await notifyGuest(changeText);
    setBusy(false);
    setOpen(null);
    setMsg({ tone: "ok", text: [t.datesChanged, refundNote, diff > 0 ? t.sendLinkForDiff : null, notify && convo ? t.guestNotified : null].filter(Boolean).join(" ") });
  }

  // Avsluttede opphold kan ikke endres eller avbestilles.
  const over = b.checkOut <= today;
  if (over && !cancelled) return due > 0 ? <Button variant="primary" disabled={busy} onClick={paymentLink}><CreditCard className="h-4 w-4" />{t.sendPaymentLink}</Button> : null;

  if (extranet && !cancelled) {
    return (
      <>
        <a href={extranet} target="_blank" rel="noreferrer"><Button><ExternalLink className="h-4 w-4" />{t.changeIn(ch)}</Button></a>
        <a href={extranet} target="_blank" rel="noreferrer"><Button><Ban className="h-4 w-4" />{t.cancelIn(ch)}</Button></a>
        <p className="w-full text-right text-xs text-muted">{t.ownedBy(ch)}</p>
      </>
    );
  }

  return (
    <>
      {!cancelled && (
        <>
          <Button onClick={() => setOpen("datoer")}><CalendarDays className="h-4 w-4" />{t.changeDates}</Button>
          {due > 0 && <Button disabled={busy} onClick={() => run(() => updateBookingAction(b.id, { paid: b.total }), t.markedPaid)}><Wallet className="h-4 w-4" />{t.markPaid}</Button>}
          <Button onClick={() => { setInfo(null); setRefundAmount(local.amount); setPaymentAccess(null); setOpen("avbestill"); }}><Ban className="h-4 w-4" />{t.cancel}</Button>
          {due > 0 && <Button variant="primary" disabled={busy} onClick={paymentLink}><CreditCard className="h-4 w-4" />{t.sendPaymentLink}</Button>}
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
              <h2 className="font-display text-lg font-semibold">{open === "datoer" ? t.changeDates : t.cancelTitle}</h2>
              <button onClick={() => setOpen(null)} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label={t.close}><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-4 p-6 text-sm">
              {open === "datoer" ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block"><span className="text-xs font-medium text-muted">{t.checkIn}</span><input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className={input} /></label>
                    <label className="block"><span className="text-xs font-medium text-muted">{t.checkOut}</span><input type="date" value={checkOut} min={checkIn} onChange={(e) => setCheckOut(e.target.value)} className={input} /></label>
                  </div>
                  <dl className="space-y-1.5 rounded-2xl bg-sand-50 p-4 ring-1 ring-sand-200">
                    <div className="flex justify-between"><dt className="text-muted">{t.before}</dt><dd>{t.nightsAmount(b.nights, kr(b.total))}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted">{t.after}</dt><dd>{t.nightsAmount(newNights, kr(newTotal))}</dd></div>
                    <div className="flex justify-between border-t border-sand-200 pt-1.5 font-medium">
                      <dt>{diff > 0 ? t.diffPay : diff < 0 ? t.diffRefund : t.diffNone}</dt>
                      <dd>{diff ? kr(Math.abs(diff)) : ""}</dd>
                    </div>
                  </dl>
                  <p className="text-xs text-muted">{t.changeNote}</p>
                </>
              ) : (
                <>
                  <div className="rounded-2xl bg-sand-50 p-4 ring-1 ring-sand-200">
                    {info ? (
                      <>
                        <p className="font-medium">{t.policy(info.policy.name)}</p>
                        <ul className="mt-1 space-y-0.5 text-xs text-muted">
                          {info.policy.lines.map((l) => <li key={l}>{l}</li>)}
                        </ul>
                        <p className="mt-3 text-xs">
                          {refund.daysBefore > 0 ? t.refundLeadDays(refund.daysBefore) : t.refundLeadStarted} {t.refundGives} <b>{t.refundPct(refund.pct)}</b>: {kr(refund.amount)}.
                          {info.payment && info.payment.nonRefundable > 0 && t.damageFee(kr(info.payment.nonRefundable / 100))}
                        </p>
                        {!info.payment && b.paid > 0 && paymentAccess !== null && <p className="mt-2 text-xs text-sol-600">{paymentAccess ? t.notCardNote : t.noPaymentAccessNote}</p>}
                        {info.payment && info.payment.more > 0 && <p className="mt-2 text-xs text-sol-600">{t.morePayments}</p>}
                      </>
                    ) : (
                      <p className="text-xs text-muted">{t.loadingPolicy}</p>
                    )}
                  </div>
                  <label className="block">
                    <span className="text-xs font-medium text-muted">{t.refundToGuest}</span>
                    <div className="mt-1 flex items-center gap-2">
                      <input type="number" min={0} max={maxRefund} value={refundAmount} disabled={(!!info?.payment && info.payment.more > 0) || paymentAccess === false} onChange={(e) => setRefundAmount(Math.max(0, Math.min(maxRefund, Number(e.target.value) || 0)))} className="h-10 w-40 rounded-xl bg-white px-3 ring-1 ring-sand-300" />
                      <span className="text-xs text-muted">{t.refundHint(currencyUnit(), !!info?.payment, kr(refund.amount))}</span>
                    </div>
                  </label>
                  <label className="block"><span className="text-xs font-medium text-muted">{t.reason}</span><input value={reason} onChange={(e) => setReason(e.target.value)} className={input} /></label>
                  <p className="text-xs text-muted">{t.cancelNote}</p>
                </>
              )}
              <label className="flex items-start gap-2 rounded-2xl p-3 ring-1 ring-sand-200">
                <input type="checkbox" checked={notify && !!convo} disabled={!convo} onChange={(e) => setNotify(e.target.checked)} className="mt-0.5" />
                <span>
                  <span className="font-medium">{t.notifyGuest}</span>
                  <span className="mt-0.5 block text-xs text-muted">{convo ? (open === "datoer" ? changeText : cancelText) : t.noConversation}</span>
                </span>
              </label>
              {msg?.tone === "err" && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{msg.text}</p>}
              <div className="flex justify-end gap-2">
                <Button onClick={() => setOpen(null)}>{t.back}</Button>
                {open === "datoer" ? (
                  <Button variant="primary" disabled={busy || checkOut <= checkIn} onClick={confirmChange}>{busy ? t.saving : t.confirmChange}</Button>
                ) : (
                  <Button variant="primary" className="bg-rose-600 hover:bg-rose-700" disabled={busy || !info} onClick={confirmCancel}>
                    {busy ? t.cancelling : refundAmount > 0 && info?.payment ? t.cancelAndRefund(kr(refundAmount)) : info?.payment || b.paid === 0 ? t.cancelNoRefund : t.cancel}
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
