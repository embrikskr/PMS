"use client";
import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { addDays, differenceInCalendarDays, format } from "date-fns";
import { Download, Plus, Search, X, CreditCard } from "lucide-react";
import { Badge, Button, Card, PageHeader, Photo, Tabs, Avatar } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { bookings, channelName, getGuest, getProperty, img, nightlyRate, properties, today } from "@/lib/app/data";
import { d, kr, range } from "@/lib/app/format";
import type { ChannelId } from "@/lib/app/types";
import { statusTone } from "@/lib/app/format";


type View = "kommende" | "inne" | "tidligere" | "alle";

function BookingsInner() {
  const params = useSearchParams();
  const router = useRouter();
  const [view, setView] = useState<View>("kommende");
  const [q, setQ] = useState("");
  const [channel, setChannel] = useState<ChannelId | "alle">("alle");
  const [prop, setProp] = useState("alle");

  const list = useMemo(() => {
    return bookings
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
        return b.code.toLowerCase().includes(s) || getGuest(b.guestId).name.toLowerCase().includes(s) || getProperty(b.propertyId).name.toLowerCase().includes(s);
      })
      .sort((a, b) => (view === "tidligere" ? +b.checkIn - +a.checkIn : +a.checkIn - +b.checkIn));
  }, [view, q, channel, prop]);

  const total = list.reduce((s, b) => s + b.total, 0);

  return (
    <div>
      <PageHeader
        title="Bookinger"
        subtitle={`${list.length} bookinger · ${kr(total)} i verdi`}
        actions={
          <>
            <Button><Download className="h-4 w-4" />Eksporter CSV</Button>
            <Button variant="primary" onClick={() => router.push("/app/bookinger?ny=1")}><Plus className="h-4 w-4" />Ny booking</Button>
          </>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-sand-200 p-4">
          <Tabs
            value={view}
            onChange={setView}
            tabs={[
              { id: "kommende", label: "Kommende" },
              { id: "inne", label: "Inne nå" },
              { id: "tidligere", label: "Tidligere" },
              { id: "alle", label: "Alle" },
            ]}
          />
          <div className="flex h-9 flex-1 items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-sand-300 sm:max-w-xs">
            <Search className="h-4 w-4 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Gjest, kode eller eiendom" className="w-full bg-transparent text-sm outline-none" />
          </div>
          <select value={channel} onChange={(e) => setChannel(e.target.value as ChannelId | "alle")} className="h-9 rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300">
            <option value="alle">Alle kanaler</option>
            {(["airbnb", "booking", "vrbo", "expedia", "google", "direct"] as ChannelId[]).map((c) => <option key={c} value={c}>{channelName(c)}</option>)}
          </select>
          <select value={prop} onChange={(e) => setProp(e.target.value)} className="h-9 rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300">
            <option value="alle">Alle eiendommer</option>
            {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-sand-200 text-left text-xs text-muted">
                <th className="px-4 py-2.5 font-medium">Gjest</th>
                <th className="px-4 py-2.5 font-medium">Eiendom</th>
                <th className="px-4 py-2.5 font-medium">Datoer</th>
                <th className="px-4 py-2.5 font-medium">Kanal</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Betaling</th>
                <th className="px-4 py-2.5 text-right font-medium">Totalt</th>
              </tr>
            </thead>
            <tbody>
              {list.slice(0, 80).map((b) => {
                const g = getGuest(b.guestId);
                const p = getProperty(b.propertyId);
                const inDays = differenceInCalendarDays(b.checkIn, today);
                return (
                  <tr key={b.id} onClick={() => router.push(`/app/bookinger/${b.id}`)} className="cursor-pointer border-b border-sand-100 hover:bg-sand-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={g.name} color={g.avatar} size={32} />
                        <div>
                          <p className="font-medium">{g.flag} {g.name}</p>
                          <p className="text-xs text-muted">{b.code} · {b.adults + b.children} gjester</p>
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
                      <p>{range(b.checkIn, b.checkOut)}</p>
                      <p className="text-xs text-muted">{b.nights} netter{inDays > 0 && inDays < 15 ? ` · om ${inDays} d` : ""}</p>
                    </td>
                    <td className="px-4 py-3"><span className="flex items-center gap-2"><ChannelIcon channel={b.channel} size={22} />{channelName(b.channel)}</span></td>
                    <td className="px-4 py-3"><Badge tone={statusTone[b.status]}>{b.status}</Badge></td>
                    <td className="px-4 py-3">
                      {b.paid >= b.total ? <Badge tone="green">Betalt</Badge> : b.paid > 0 ? <Badge tone="amber">Depositum</Badge> : <Badge tone="red">Ubetalt</Badge>}
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">{kr(b.total)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {list.length === 0 && <p className="p-10 text-center text-sm text-muted">Ingen bookinger matcher filteret.</p>}
        </div>
      </Card>

      {params.get("ny") && <NewBooking initialProperty={params.get("p") ?? properties[0].id} onClose={() => router.push("/app/bookinger")} />}
    </div>
  );
}

function NewBooking({ initialProperty, onClose }: { initialProperty: string; onClose: () => void }) {
  const [pid, setPid] = useState(initialProperty);
  const [from, setFrom] = useState(format(addDays(today, 7), "yyyy-MM-dd"));
  const [to, setTo] = useState(format(addDays(today, 10), "yyyy-MM-dd"));
  const [done, setDone] = useState(false);
  const p = getProperty(pid);
  const nights = Math.max(1, differenceInCalendarDays(new Date(to), new Date(from)));
  let acc = 0;
  for (let i = 0; i < nights; i++) acc += nightlyRate(p, addDays(new Date(from), i));

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-fjord-950/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-sand-200 px-6 py-4">
          <h2 className="font-display text-xl font-semibold">Ny booking</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label="Lukk"><X className="h-4 w-4" /></button>
        </div>
        {done ? (
          <div className="p-10 text-center">
            <p className="text-4xl">✅</p>
            <p className="mt-3 font-display text-xl font-semibold">Booking opprettet</p>
            <p className="mt-1 text-sm text-muted">Datoene er blokkert på alle kanaler, og gjesten har fått betalingslenke med Vipps og kort.</p>
            <Button variant="primary" className="mt-6" onClick={onClose}>Ferdig</Button>
          </div>
        ) : (
          <div className="grid gap-6 p-6 md:grid-cols-[1fr_240px]">
            <div className="space-y-4">
              <label className="block text-sm">
                <span className="text-xs font-medium text-muted">Eiendom</span>
                <select value={pid} onChange={(e) => setPid(e.target.value)} className="mt-1 h-10 w-full rounded-xl bg-white px-3 ring-1 ring-sand-300">
                  {properties.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm"><span className="text-xs font-medium text-muted">Innsjekk</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 h-10 w-full rounded-xl px-3 ring-1 ring-sand-300" /></label>
                <label className="block text-sm"><span className="text-xs font-medium text-muted">Utsjekk</span><input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 h-10 w-full rounded-xl px-3 ring-1 ring-sand-300" /></label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm"><span className="text-xs font-medium text-muted">Gjestens navn</span><input placeholder="Ola Nordmann" className="mt-1 h-10 w-full rounded-xl px-3 ring-1 ring-sand-300" /></label>
                <label className="block text-sm"><span className="text-xs font-medium text-muted">Antall gjester</span><input type="number" defaultValue={2} min={1} max={p.maxGuests} className="mt-1 h-10 w-full rounded-xl px-3 ring-1 ring-sand-300" /></label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm"><span className="text-xs font-medium text-muted">E-post</span><input type="email" placeholder="ola@eksempel.no" className="mt-1 h-10 w-full rounded-xl px-3 ring-1 ring-sand-300" /></label>
                <label className="block text-sm"><span className="text-xs font-medium text-muted">Telefon</span><input placeholder="+47" className="mt-1 h-10 w-full rounded-xl px-3 ring-1 ring-sand-300" /></label>
              </div>
              <label className="block text-sm">
                <span className="text-xs font-medium text-muted">Kilde</span>
                <select className="mt-1 h-10 w-full rounded-xl bg-white px-3 ring-1 ring-sand-300">
                  <option>Direkte (telefon / e-post)</option>
                  <option>Eget bruk / eier</option>
                  <option>Annen kanal</option>
                </select>
              </label>
            </div>
            <div className="rounded-2xl bg-sand-50 p-4 ring-1 ring-sand-200">
              <Photo src={img(p.images[0], 500)} alt="" className="mb-3 h-28 w-full rounded-xl" />
              <p className="text-sm font-semibold">{p.name}</p>
              <dl className="mt-3 space-y-1.5 text-sm">
                <div className="flex justify-between"><dt className="text-muted">{nights} netter</dt><dd>{kr(acc)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Rengjøring</dt><dd>{kr(p.cleaningFee)}</dd></div>
                <div className="flex justify-between border-t border-sand-200 pt-1.5 font-semibold"><dt>Totalt</dt><dd>{kr(acc + p.cleaningFee)}</dd></div>
              </dl>
              <Button variant="primary" className="mt-4 w-full" onClick={() => setDone(true)}><CreditCard className="h-4 w-4" />Opprett og send betalingslenke</Button>
              <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-muted"><ChannelIcon channel="vipps" size={14} bare /> Vipps, kort og faktura</p>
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
