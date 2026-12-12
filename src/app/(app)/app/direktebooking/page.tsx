"use client";
import { useState } from "react";
import { features } from "@/lib/features";
import { Copy, ExternalLink, Globe, Palette, Percent, Star, Tag, Code2 } from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader, Photo, Toggle } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { kr } from "@/lib/app/format";
import { img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";

const accents = ["#0f3d3e", "#7c5cff", "#b2701f", "#1A4FA3", "#be123c"];

export default function DirectBookingPage() {
  const { properties, org } = useData();
  const [accent, setAccent] = useState(accents[0]);
  const [title, setTitle] = useState("Nordic Hosts");
  return (
    <div>
      <PageHeader
        title="Direktebooking"
        subtitle="Din egen bookingside uten provisjon. Gjestene betaler med kort."
        actions={<><a href={`/book/${org.slug}`} target="_blank" rel="noreferrer"><Button><ExternalLink className="h-4 w-4" />Åpne siden</Button></a><Button variant="primary">Publiser endringer</Button></>}
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card className="overflow-hidden">
          <div className="flex items-center gap-2 border-b border-sand-200 bg-sand-50 px-4 py-2">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-300" /><span className="h-2.5 w-2.5 rounded-full bg-sol-300" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
            <span className="ml-3 flex-1 rounded-md bg-white px-3 py-1 text-xs text-muted ring-1 ring-sand-200">{`fjordly.no/book/${org.slug}`}</span>
          </div>
          <div className="relative h-64">
            <Photo src={img("1506974210756-8e1b8985d348", 1600)} alt="" className="absolute inset-0 h-full w-full" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-black/10" />
            <div className="absolute inset-x-0 bottom-0 p-6 text-white">
              <p className="font-display text-3xl font-semibold">{title}</p>
              <p className="text-sm text-white/85">Hytter og leiligheter fra Lofoten til Stockholm – book direkte og få beste pris</p>
              <div className="mt-4 flex max-w-xl flex-wrap gap-2 rounded-2xl bg-white p-2 text-sm text-ink">
                <span className="flex-1 rounded-xl px-3 py-2 text-muted">Hvor vil du?</span>
                <span className="rounded-xl px-3 py-2 text-muted">Datoer</span>
                <span className="rounded-xl px-3 py-2 text-muted">2 gjester</span>
                <span className="rounded-xl px-4 py-2 font-medium text-white" style={{ background: accent }}>Søk</span>
              </div>
            </div>
          </div>
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {properties.slice(0, 6).map((p) => (
              <div key={p.id}>
                <Photo src={img(p.images[0], 500)} alt={p.name} className="h-36 w-full rounded-xl" />
                <div className="mt-2 flex items-start justify-between gap-2">
                  <div><p className="text-sm font-semibold">{p.name}</p><p className="text-xs text-muted">{p.city} · {p.maxGuests} gjester</p></div>
                  <span className="flex items-center gap-0.5 text-xs"><Star className="h-3 w-3 fill-current" style={{ color: accent }} />{p.rating.toFixed(2)}</span>
                </div>
                <p className="mt-1 text-sm"><b>{kr(Math.round(p.baseRate * 0.95))}</b> <span className="text-xs text-muted">natt · <s>{kr(p.baseRate)}</s></span></p>
              </div>
            ))}
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Utseende" icon={<Palette className="h-4 w-4 text-fjord-500" />} />
            <div className="space-y-4 px-5 pb-5">
              <label className="block"><span className="text-xs font-medium text-muted">Navn på siden</span><input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 h-10 w-full rounded-xl px-3 text-sm ring-1 ring-sand-300" /></label>
              <div><span className="text-xs font-medium text-muted">Aksentfarge</span><div className="mt-1 flex gap-2">{accents.map((a) => <button key={a} onClick={() => setAccent(a)} className="h-8 w-8 rounded-full ring-2 ring-offset-2 cursor-pointer" style={{ background: a, ["--tw-ring-color" as string]: accent === a ? a : "transparent" }} aria-label={a} />)}</div></div>
              <label className="block"><span className="text-xs font-medium text-muted">Eget domene</span><div className="mt-1 flex items-center gap-2"><Globe className="h-4 w-4 text-muted" /><input defaultValue="book.nordichosts.no" className="h-10 flex-1 rounded-xl px-3 text-sm ring-1 ring-sand-300" /></div></label>
            </div>
          </Card>
          <Card>
            <CardHeader title="Betaling" />
            <ul className="space-y-3 px-5 pb-5 text-sm">
              {features.vipps && <li className="flex items-center gap-3"><ChannelIcon channel="vipps" size={28} /><span className="flex-1">Vipps MobilePay</span><Toggle on label="Vipps" /></li>}
              <li className="flex items-center gap-3"><ChannelIcon channel="stripe" size={28} /><span className="flex-1">Kort (Stripe)</span><Toggle on label="Kort" /></li>
              <li className="flex items-center gap-3"><span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#ffb3c7] text-[10px] font-bold">K.</span><span className="flex-1">Klarna – del opp betalingen</span><Toggle on={false} label="Klarna" /></li>
              <li className="flex items-center gap-3"><span className="flex h-7 w-7 items-center justify-center rounded-md bg-sand-100 text-[10px] font-bold">30%</span><span className="flex-1">Depositum ved booking</span><Badge tone="fjord">30 %</Badge></li>
            </ul>
          </Card>
          <Card>
            <CardHeader title="Rabattkoder" icon={<Tag className="h-4 w-4 text-fjord-500" />} action={<Button size="sm">Ny kode</Button>} />
            <ul className="space-y-2 px-5 pb-5 text-sm">
              <li className="flex items-center gap-2"><code className="rounded bg-sand-100 px-2 py-0.5 text-xs">VELKOMMEN10</code><span className="flex-1 text-muted">Stamgjester</span><Badge tone="green"><Percent className="h-3 w-3" />10</Badge></li>
              <li className="flex items-center gap-2"><code className="rounded bg-sand-100 px-2 py-0.5 text-xs">VINTER25</code><span className="flex-1 text-muted">Hverdager jan–mar</span><Badge tone="green"><Percent className="h-3 w-3" />25</Badge></li>
            </ul>
          </Card>
          <Card className="p-5">
            <p className="flex items-center gap-2 text-sm font-semibold"><Code2 className="h-4 w-4 text-fjord-500" />Bookingwidget</p>
            <p className="mt-1 text-xs text-muted">Lim inn på din egen nettside (WordPress, Wix, Squarespace).</p>
            <div className="mt-3 flex items-center gap-2 rounded-lg bg-ink p-3 font-mono text-[11px] text-emerald-200">
              <span className="flex-1 truncate">{`<script src="https://fjordly.no/widget.js" data-org="${org.slug}"></script>`}</span>
              <Copy className="h-3.5 w-3.5 cursor-pointer text-white/60" />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
