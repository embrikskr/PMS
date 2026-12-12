"use client";
import Link from "next/link";
import { use, useState } from "react";
import { ArrowLeft, CalendarDays, Gift, Mail, MessageSquare, Phone, Plus, Star, StickyNote, UserX } from "lucide-react";
import { Avatar, Badge, Button, Card, CardHeader, Empty } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { ago, d, kr, range } from "@/lib/app/format";
import { channelName } from "@/lib/app/data";
import { useData } from "@/lib/app/store";

const languages: Record<string, string> = { nb: "Norsk", en: "Engelsk", de: "Tysk", sv: "Svensk", da: "Dansk", fr: "Fransk", nl: "Nederlandsk" };

export default function GuestProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { guests, bookings, conversations, reviews, getProperty, today } = useData();
  const g = guests.find((x) => x.id === id);
  const [notes, setNotes] = useState<{ text: string; at: Date }[]>([
    { text: "Foretrekker sen innsjekk. Har hund (liten, rolig).", at: new Date(today.getTime() - 86400000 * 40) },
  ]);
  const [draft, setDraft] = useState("");
  const [tags, setTags] = useState<string[]>(g?.tags ?? []);
  const [blocked, setBlocked] = useState(false);

  if (!g)
    return (
      <Card>
        <Empty icon={<UserX className="h-6 w-6" />} title="Fant ikke gjesten" text="Gjesten kan være slettet eller slått sammen med en annen profil." />
      </Card>
    );

  const stays = bookings.filter((b) => b.guestId === g.id).sort((a, b) => +b.checkIn - +a.checkIn);
  const upcoming = stays.filter((b) => b.checkIn >= today && b.status !== "avbestilt");
  const convs = conversations.filter((c) => c.guestId === g.id);
  const revs = reviews.filter((r) => r.guestId === g.id);
  const nights = stays.filter((b) => b.status !== "avbestilt").reduce((s, b) => s + b.nights, 0);
  const favorite = (() => {
    const m = new Map<string, number>();
    stays.forEach((b) => m.set(b.propertyId, (m.get(b.propertyId) ?? 0) + 1));
    const top = [...m.entries()].sort((a, b) => b[1] - a[1])[0];
    return top ? getProperty(top[0]).nickname : "–";
  })();
  const channels = [...new Set(stays.map((b) => b.channel))];

  return (
    <div className="space-y-6">
      <Link href={`/app/gjester?g=${g.id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Alle gjester
      </Link>

      <Card className="p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-center">
          <Avatar name={g.name} color={g.avatar} size={72} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold tracking-tight text-fjord-900">{g.name}</h1>
              {g.stays > 2 && <Badge tone="green">Stamgjest</Badge>}
              {blocked && <Badge tone="red">Blokkert</Badge>}
            </div>
            <p className="mt-1 text-sm text-muted">
              {g.flag} {g.country} · snakker {languages[g.language] ?? g.language}
            </p>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <span className="flex items-center gap-1.5"><Mail className="h-4 w-4 text-muted" />{g.email}</span>
              <span className="flex items-center gap-1.5"><Phone className="h-4 w-4 text-muted" />{g.phone}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={convs[0] ? `/app/innboks?c=${convs[0].id}` : "/app/innboks"}><Button><MessageSquare className="h-4 w-4" />Send melding</Button></Link>
            <Link href="/app/bookinger?ny=1"><Button variant="primary"><Plus className="h-4 w-4" />Ny booking</Button></Link>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
          {[
            ["Opphold", String(stays.length)],
            ["Netter", String(nights)],
            ["Totalt brukt", kr(g.totalSpent)],
            ["Favoritt", favorite],
            ["Vertsvurdering", g.rating ? `${g.rating} / 5` : "–"],
          ].map(([l, v]) => (
            <div key={l} className="rounded-xl bg-sand-50 p-3">
              <p className="text-[11px] text-muted">{l}</p>
              <p className="mt-0.5 truncate font-semibold tabular-nums">{v}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Opphold" subtitle={`${upcoming.length} kommende · ${stays.length - upcoming.length} tidligere`} icon={<CalendarDays className="h-4 w-4 text-fjord-500" />} />
            <ul className="divide-y divide-sand-100 border-t border-sand-200">
              {stays.map((b) => (
                <li key={b.id}>
                  <Link href={`/app/bookinger/${b.id}`} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-sand-50">
                    <ChannelIcon channel={b.channel} size={22} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{getProperty(b.propertyId).name}</p>
                      <p className="text-xs text-muted">{range(b.checkIn, b.checkOut)} · {b.nights} netter · {channelName(b.channel)}</p>
                    </div>
                    <Badge tone={b.status === "avbestilt" ? "red" : b.checkIn >= today ? "blue" : "neutral"}>
                      {b.status === "avbestilt" ? "Avbestilt" : b.checkIn >= today ? "Kommende" : "Fullført"}
                    </Badge>
                    <span className="w-24 text-right font-medium tabular-nums">{kr(b.total)}</span>
                  </Link>
                </li>
              ))}
              {stays.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted">Ingen opphold ennå.</li>}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Meldinger" subtitle={`${convs.length} samtaler`} icon={<MessageSquare className="h-4 w-4 text-fjord-500" />} />
            <ul className="divide-y divide-sand-100 border-t border-sand-200">
              {convs.map((c) => {
                const last = c.messages[c.messages.length - 1];
                return (
                  <li key={c.id}>
                    <Link href={`/app/innboks?c=${c.id}`} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-sand-50">
                      <ChannelIcon channel={c.channel} size={20} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{c.topic || "Samtale"}</p>
                        <p className="truncate text-xs text-muted">{last ? (last.translated ?? last.text) : ""}</p>
                      </div>
                      <span className="text-[11px] text-muted" suppressHydrationWarning>{last ? ago(last.at) : ""}</span>
                    </Link>
                  </li>
                );
              })}
              {convs.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted">Ingen meldinger.</li>}
            </ul>
          </Card>

          {revs.length > 0 && (
            <Card>
              <CardHeader title="Anmeldelser fra gjesten" icon={<Star className="h-4 w-4 text-fjord-500" />} />
              <div className="space-y-3 px-5 pb-5">
                {revs.map((r) => (
                  <div key={r.id} className="rounded-xl bg-sand-50 p-4 ring-1 ring-sand-200">
                    <p className="text-sol-500">{"★".repeat(r.rating)}<span className="text-sand-300">{"★".repeat(5 - r.rating)}</span></p>
                    <p className="mt-1 text-sm">{r.text}</p>
                    <p className="mt-1 text-[11px] text-muted">{getProperty(r.propertyId).nickname} · {d(r.at)}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <p className="flex items-center gap-1.5 text-sm font-semibold"><StickyNote className="h-4 w-4 text-fjord-500" />Interne notater</p>
            <p className="text-xs text-muted">Vises bare for teamet ditt, aldri for gjesten.</p>
            <ul className="mt-3 space-y-2">
              {notes.map((n, i) => (
                <li key={i} className="rounded-xl bg-sol-50 p-3 text-sm ring-1 ring-sol-200">
                  {n.text}
                  <p className="mt-1 text-[11px] text-muted">{d(n.at)}</p>
                </li>
              ))}
            </ul>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!draft.trim()) return;
                setNotes([{ text: draft.trim(), at: new Date() }, ...notes]);
                setDraft("");
              }}
              className="mt-3 space-y-2"
            >
              <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} placeholder="F.eks. allergier, ønsker, hva som gikk bra" className="w-full resize-none rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400" />
              <Button size="sm" type="submit" disabled={!draft.trim()}>Lagre notat</Button>
            </form>
          </Card>

          <Card className="p-5">
            <p className="text-sm font-semibold">Merker</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <button key={t} onClick={() => setTags(tags.filter((x) => x !== t))} className="cursor-pointer" title="Fjern">
                  <Badge tone="fjord">{t} ×</Badge>
                </button>
              ))}
              {["VIP", "Familie", "Hund", "Bedrift", "Ikke lei ut igjen"].filter((t) => !tags.includes(t)).map((t) => (
                <button key={t} onClick={() => setTags([...tags, t])} className="cursor-pointer"><Badge>+ {t}</Badge></button>
              ))}
            </div>
            <p className="mt-4 text-sm font-semibold">Kanaler</p>
            <div className="mt-2 flex gap-2">{channels.map((c) => <ChannelIcon key={c} channel={c} size={22} />)}</div>
          </Card>

          <Card className="p-5">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-sol-600"><Gift className="h-4 w-4" />Få gjesten tilbake</p>
            <p className="mt-1 text-xs text-muted">Send en personlig rabattkode på 10 % for direktebooking. Den gjelder i 12 måneder.</p>
            <Link href={convs[0] ? `/app/innboks?c=${convs[0].id}` : "/app/innboks"}><Button size="sm" className="mt-3"><Mail className="h-3.5 w-3.5" />Send tilbud</Button></Link>
          </Card>

          <Card className="p-5">
            <p className="text-sm font-semibold">Personvern</p>
            <p className="mt-1 text-xs text-muted">Gjesten kan be om innsyn eller sletting (GDPR). Bookinger som må lagres for regnskapet, beholdes anonymisert i 5 år.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm">Last ned data</Button>
              <Button size="sm" variant="ghost" onClick={() => setBlocked(!blocked)}>{blocked ? "Opphev blokkering" : "Blokker gjest"}</Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
