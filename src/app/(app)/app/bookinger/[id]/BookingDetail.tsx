"use client";
import Link from "next/link";
import { useEffect } from "react";
import { addDays } from "date-fns";
import {
  ArrowLeft,
  CalendarDays,
  Copy,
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
} from "lucide-react";
import { Avatar, Badge, Button, Card, CardHeader, Photo } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { channelName, conversations, getBooking, getGuest, getProperty, img, tasks } from "@/lib/app/data";
import { d, kr, statusTone } from "@/lib/app/format";
import { useAi } from "@/lib/app/ai-client";

export function BookingDetail({ id }: { id: string }) {
  const b = getBooking(id)!;
  const p = getProperty(b.propertyId);
  const g = getGuest(b.guestId);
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
  const timeline = [
    { label: "Booking mottatt", at: b.createdAt, done: true },
    { label: "Bekreftelse sendt automatisk", at: b.createdAt, done: true },
    { label: "Betaling mottatt", at: addDays(b.createdAt, 0), done: b.paid > 0 },
    { label: "Dørkode generert og sendt", at: addDays(b.checkIn, -1), done: b.status === "innsjekket" || b.status === "fullført" },
    { label: "Innsjekk", at: b.checkIn, done: b.status === "innsjekket" || b.status === "fullført" },
    { label: "Utsjekk og vask", at: b.checkOut, done: b.status === "fullført" },
    { label: "Be om anmeldelse", at: addDays(b.checkOut, 1), done: b.status === "fullført" },
  ];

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
          <Button><CalendarDays className="h-4 w-4" />Endre datoer</Button>
          <Button variant="primary"><CreditCard className="h-4 w-4" />Send betalingslenke</Button>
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
                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-fjord-50 p-3 text-sm">
                  <KeyRound className="h-4 w-4 text-fjord-600" />
                  <span className="text-fjord-900">{p.lockType} · kode <b className="tabular-nums">{(4000 + Number(b.id.slice(1)) * 7).toString().slice(-4)}#</b></span>
                  <span className="text-xs text-fjord-700/80">Gyldig {d(b.checkIn)} kl {p.checkInTime} – {d(b.checkOut)} kl {p.checkOutTime}</span>
                </div>
              </div>
            </div>
          </Card>

          <Card className="border-violet-200 bg-[linear-gradient(180deg,#f6f3ff,white)]">
            <CardHeader title="AI-oppsummering" subtitle="Alt du trenger å vite om gjesten og oppholdet" icon={<Sparkles className="h-4 w-4 text-nordlys" />} />
            <div className="px-5 pb-5 text-sm leading-relaxed text-ink/85">
              {summary.loading ? (
                <div className="space-y-2"><div className="h-3 w-full animate-pulse rounded bg-violet-100" /><div className="h-3 w-4/5 animate-pulse rounded bg-violet-100" /></div>
              ) : (
                summary.result?.text
              )}
              {b.notes && <p className="mt-3 rounded-xl bg-sol-50 p-3 text-sol-600">📝 Notat fra gjesten: {b.notes}</p>}
            </div>
          </Card>

          <Card>
            <CardHeader title="Gjestereisen" subtitle="Automatiske steg for denne bookingen" />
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
              <CardHeader title="Oppgaver" subtitle="Opprettet automatisk fra bookingen" />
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
              {b.paid < b.total && (
                <Button className="mt-3 w-full" variant="secondary"><ChannelIcon channel="vipps" size={16} bare /> Send Vipps-forespørsel</Button>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Gjest" icon={<Users className="h-4 w-4 text-fjord-500" />} action={<Link href={`/app/gjester?g=${g.id}`} className="text-xs font-medium text-fjord-600 hover:underline">Profil</Link>} />
            <ul className="space-y-2.5 px-5 pb-5 text-sm">
              <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-muted" />{g.email}<Copy className="ml-auto h-3.5 w-3.5 cursor-pointer text-muted" /></li>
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
                <Link href={`/app/innboks?c=${convo.id}`}><Button variant="ai" size="sm" className="mt-3"><Send className="h-3.5 w-3.5" />Svar med AI-utkast</Button></Link>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
