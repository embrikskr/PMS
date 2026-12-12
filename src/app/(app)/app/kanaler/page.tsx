"use client";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Copy, Link2, Plus, RefreshCw, Plug, ShieldCheck } from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader, Photo, Toggle } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import type { ChannelId } from "@/lib/app/types";
import { channelName, img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";

const channels: { id: ChannelId; desc: string; mode: string; markup: string }[] = [
  { id: "airbnb", desc: "Største kanal for hytter og leiligheter i Norden", mode: "API via Channex", markup: "0 %" },
  { id: "booking", desc: "Sterk på bygjester og utenlandske turister", mode: "API via Channex", markup: "+15 %" },
  { id: "vrbo", desc: "Familier og større grupper, mye fra USA og Tyskland", mode: "iCal", markup: "+8 %" },
  { id: "expedia", desc: "Pakkereiser og hotellgjester", mode: "API via Channex", markup: "+18 %" },
  { id: "google", desc: "Gratis visning i Google Søk og Maps", mode: "Direktekobling", markup: "0 %" },
  { id: "direct", desc: "Din egen bookingside med Vipps og kort", mode: "Innebygd", markup: "−5 %" },
];

const more = ["Agoda", "Trip.com", "Hotels.com", "Holidu", "HomeToGo", "Tripadvisor", "Finn.no reise", "Novasol"];

const log = [
  { t: "for 1 min siden", c: "airbnb" as ChannelId, m: "Priser for 60 netter oppdatert på Trysil Ski-in Lodge", ok: true },
  { t: "for 4 min siden", c: "booking" as ChannelId, m: "Ny booking importert: Bryggeloftet, 3 netter", ok: true },
  { t: "for 12 min siden", c: "vrbo" as ChannelId, m: "iCal hentet (Fjordhytta) – ingen endringer", ok: true },
  { t: "for 38 min siden", c: "expedia" as ChannelId, m: "Tilgjengelighet avvist: minimum 2 netter mangler i Expedia", ok: false },
  { t: "for 1 t siden", c: "airbnb" as ChannelId, m: "Melding synket fra gjest (Reine Rorbu)", ok: true },
];

export default function ChannelsPage() {
  const { activeBookings, properties } = useData();
  const [ical, setIcal] = useState(false);
  return (
    <div>
      <PageHeader
        title="Kanaler"
        subtitle="Én kalender, alle kanaler. Priser, tilgjengelighet, bookinger og meldinger synkes automatisk."
        actions={<Button variant="primary"><Plus className="h-4 w-4" />Koble til kanal</Button>}
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card className="flex items-center gap-3 p-4"><CheckCircle2 className="h-8 w-8 text-emerald-500" /><div><p className="text-sm font-semibold">Alle kanaler synket</p><p className="text-xs text-muted">Siste fulle synk for 1 minutt siden</p></div></Card>
        <Card className="flex items-center gap-3 p-4"><ShieldCheck className="h-8 w-8 text-fjord-500" /><div><p className="text-sm font-semibold">0 dobbeltbookinger</p><p className="text-xs text-muted">Konfliktvakt overvåker hver endring</p></div></Card>
        <Card className="flex items-center gap-3 p-4"><AlertTriangle className="h-8 w-8 text-sol-500" /><div><p className="text-sm font-semibold">1 varsel</p><p className="text-xs text-muted">Expedia: regel for minimum netter mangler</p></div></Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {channels.map((c) => {
          const connected = properties.filter((p) => p.channels.includes(c.id));
          const count = activeBookings.filter((b) => b.channel === c.id).length;
          return (
            <Card key={c.id} className="p-5">
              <div className="flex items-start gap-3">
                <ChannelIcon channel={c.id} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{channelName(c.id)}</p>
                  <p className="text-xs text-muted">{c.desc}</p>
                </div>
                <Badge tone="green">Tilkoblet</Badge>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-md bg-sand-50 p-2"><p className="text-base font-semibold">{connected.length}</p><p className="text-muted">eiendommer</p></div>
                <div className="rounded-md bg-sand-50 p-2"><p className="text-base font-semibold">{count}</p><p className="text-muted">bookinger</p></div>
                <div className="rounded-md bg-sand-50 p-2"><p className="text-base font-semibold">{c.markup}</p><p className="text-muted">påslag</p></div>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <div className="flex -space-x-2">
                  {connected.slice(0, 5).map((p) => <Photo key={p.id} src={img(p.images[0], 80)} alt={p.nickname} className="h-7 w-7 rounded-full ring-2 ring-white" />)}
                </div>
                <span className="flex items-center gap-1 text-[11px] text-muted"><Plug className="h-3 w-3" />{c.mode}</span>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Synklogg" subtitle="Alt som går inn og ut, i sanntid" action={<Button size="sm"><RefreshCw className="h-3.5 w-3.5" />Synk nå</Button>} />
          <ul className="divide-y divide-sand-100 px-5 pb-3">
            {log.map((l, i) => (
              <li key={i} className="flex items-center gap-3 py-3 text-sm">
                <ChannelIcon channel={l.c} size={24} />
                <span className="flex-1">{l.m}</span>
                {l.ok ? <Badge tone="green">OK</Badge> : <Badge tone="amber">Sjekk</Badge>}
                <span className="w-28 text-right text-xs text-muted">{l.t}</span>
              </li>
            ))}
          </ul>
        </Card>
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-semibold"><Link2 className="h-4 w-4 text-fjord-500" />iCal-kalendere</p>
              <Toggle on={ical} onChange={setIcal} label="Vis iCal" />
            </div>
            <p className="mt-1 text-xs text-muted">For kanaler uten API. Vi henter hvert 5. minutt og sender ut vår egen kalender.</p>
            {ical && (
              <div className="mt-3 space-y-2">
                {properties.slice(0, 3).map((p) => (
                  <div key={p.id} className="flex items-center gap-2 rounded-lg bg-sand-50 p-2 text-xs">
                    <span className="w-20 truncate font-medium">{p.nickname}</span>
                    <code className="flex-1 truncate text-muted">fjordly.no/api/ical/{p.id}-x7k2.ics</code>
                    <Copy className="h-3.5 w-3.5 cursor-pointer text-muted" />
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card className="p-5">
            <p className="text-sm font-semibold">Flere kanaler</p>
            <p className="mt-1 text-xs text-muted">Tilgjengelig gjennom kanalmanageren vår.</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {more.map((m) => <span key={m} className="rounded-full bg-sand-50 px-2.5 py-1 text-xs ring-1 ring-sand-200">{m}</span>)}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
