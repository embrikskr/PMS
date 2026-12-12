"use client";
import Link from "next/link";
import { useState } from "react";
import { addDays } from "date-fns";
import {
  ArrowLeft,
  BedDouble,
  Bath,
  Users,
  KeyRound,
  MapPin,
  Sparkles,
  Star,
  Wifi,
  BookOpen,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { Badge, Button, Card, CardHeader, Photo, Tabs, Toggle, Progress } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { kr, range } from "@/lib/app/format";
import { useAi } from "@/lib/app/ai-client";
import type { ChannelId } from "@/lib/app/types";
import { channelName, img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";

type Tab = "oversikt" | "priser" | "kanaler" | "annonse" | "guide";

export function PropertyDetail({ id }: { id: string }) {
  const { guestFor, activeBookings, getProperty, reviews, today, occupancy, revenueBetween } = useData();
  const p = getProperty(id);
  const [tab, setTab] = useState<Tab>("oversikt");
  const upcoming = activeBookings.filter((b) => b.propertyId === p.id && b.checkOut > today).slice(0, 5);
  const occ = occupancy(today, 30, p.id);

  return (
    <div>
      <Link href="/app/eiendommer" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" />Eiendommer</Link>

      <div className="grid h-[320px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-3xl">
        <Photo src={img(p.images[0], 1400)} alt={p.name} className="col-span-4 row-span-2 h-full w-full md:col-span-2" />
        <Photo src={img(p.images[1], 700)} alt="" className="hidden h-full w-full md:block md:col-span-2" />
        <Photo src={img(p.images[2], 700)} alt="" className="hidden h-full w-full md:block" />
        <div className="relative hidden md:block">
          <Photo src={img(p.images[0], 500)} alt="" className="h-full w-full brightness-50" />
          <span className="absolute inset-0 flex items-center justify-center text-sm font-medium text-white">+ 24 bilder</span>
        </div>
      </div>

      <div className="my-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-semibold text-fjord-900">{p.name}</h1>
            <Badge tone="green">Aktiv</Badge>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted">
            <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{p.city}, {p.region}</span>
            <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-sol-400 text-sol-400" />{p.rating.toFixed(2)} ({p.reviewCount})</span>
            <span className="flex items-center gap-1"><BedDouble className="h-3.5 w-3.5" />{p.bedrooms} soverom · {p.beds} senger</span>
            <span className="flex items-center gap-1"><Bath className="h-3.5 w-3.5" />{p.bathrooms} bad</span>
            <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{p.maxGuests} gjester</span>
          </p>
        </div>
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "oversikt", label: "Oversikt" },
            { id: "priser", label: "Priser og regler" },
            { id: "kanaler", label: "Kanaler" },
            { id: "annonse", label: "Annonsetekst" },
            { id: "guide", label: "Gjesteguide" },
          ]}
        />
      </div>

      {tab === "oversikt" && (
        <div className="grid gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                { l: "Belegg 30 d", v: `${Math.round(occ)} %` },
                { l: "Inntekt 30 d", v: kr(revenueBetween(today, addDays(today, 30), p.id)) },
                { l: "Grunnpris", v: kr(p.baseRate) },
                { l: "Rengjøring", v: kr(p.cleaningFee) },
              ].map((x) => (
                <Card key={x.l} className="p-4"><p className="text-xs text-muted">{x.l}</p><p className="mt-1 text-xl font-semibold tabular-nums">{x.v}</p></Card>
              ))}
            </div>
            <Card>
              <CardHeader title="Kommende opphold" action={<Link href="/app/kalender" className="text-xs font-medium text-fjord-600 hover:underline">Kalender</Link>} />
              <ul className="px-3 pb-3">
                {upcoming.map((b) => {
                  const g = guestFor(b);
                  return (
                    <li key={b.id}>
                      <Link href={`/app/bookinger/${b.id}`} className="flex items-center gap-3 rounded-xl p-2 text-sm hover:bg-sand-50">
                        <ChannelIcon channel={b.channel} size={24} />
                        <span className="flex-1 font-medium">{g.flag} {g.name}</span>
                        <span className="text-muted">{range(b.checkIn, b.checkOut)}</span>
                        <span className="w-24 text-right font-medium tabular-nums">{kr(b.total)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Card>
            <Card>
              <CardHeader title="Fasiliteter" />
              <div className="flex flex-wrap gap-2 px-5 pb-5">
                {p.amenities.map((a) => <span key={a} className="rounded-full bg-sand-50 px-3 py-1 text-sm ring-1 ring-sand-200">{a}</span>)}
              </div>
            </Card>
          </div>
          <div className="space-y-6">
            <Card>
              <CardHeader title="Drift" />
              <dl className="space-y-3 px-5 pb-5 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Eier</dt><dd>{p.owner}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Renhold</dt><dd>{p.cleaner}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Lås</dt><dd className="flex items-center gap-1"><KeyRound className="h-3.5 w-3.5" />{p.lockType}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Inn / ut</dt><dd>{p.checkInTime} / {p.checkOutTime}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Wi-Fi</dt><dd className="flex items-center gap-1"><Wifi className="h-3.5 w-3.5" />Fjordly-Gjest</dd></div>
              </dl>
            </Card>
            <Card>
              <CardHeader title="Siste anmeldelser" />
              <ul className="space-y-3 px-5 pb-5">
                {reviews.filter((r) => r.propertyId === p.id).slice(0, 2).map((r) => (
                  <li key={r.id} className="text-sm"><p className="text-sol-500">{"★".repeat(r.rating)}</p><p className="text-ink/80">{r.text}</p></li>
                ))}
                {reviews.filter((r) => r.propertyId === p.id).length === 0 && <p className="text-sm text-muted">Ingen nye anmeldelser.</p>}
              </ul>
            </Card>
          </div>
        </div>
      )}

      {tab === "priser" && <PricingRules id={p.id} />}
      {tab === "kanaler" && <ChannelsTab id={p.id} />}
      {tab === "annonse" && <ListingTab id={p.id} />}
      {tab === "guide" && <GuideTab id={p.id} />}
    </div>
  );
}

function PricingRules({ id }: { id: string }) {
  const { getProperty } = useData();
  const p = getProperty(id);
  const [smart, setSmart] = useState(true);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Grunnpriser" subtitle="Brukes når smart prising er av" />
        <div className="grid grid-cols-2 gap-4 px-5 pb-5">
          {[
            ["Grunnpris per natt", p.baseRate],
            ["Minstepris", p.minRate],
            ["Helgetillegg (fre–lør)", "18 %"],
            ["Rengjøringsgebyr", p.cleaningFee],
            ["Ekstra gjest per natt", 250],
            ["Kjæledyr", 400],
          ].map(([l, v]) => (
            <label key={String(l)} className="block">
              <span className="text-xs font-medium text-muted">{l}</span>
              <input defaultValue={typeof v === "number" ? v.toLocaleString("nb-NO") : v} className="mt-1 h-10 w-full rounded-xl px-3 text-sm ring-1 ring-sand-300" />
            </label>
          ))}
        </div>
      </Card>
      <Card>
        <CardHeader title="Regler for opphold" />
        <div className="space-y-4 px-5 pb-5 text-sm">
          {[
            ["Minimum netter", "2 (3 i juli og påske)"],
            ["Maks netter", "28"],
            ["Forhåndsvarsel", "1 dag"],
            ["Bookingvindu", "365 dager"],
            ["Avbestilling", "Moderat – full refusjon inntil 14 dager før, 50 % inntil 7 dager før"],
          ].map(([l, v]) => (
            <div key={l} className="flex items-center justify-between border-b border-sand-100 pb-3 last:border-0"><span className="text-muted">{l}</span><span className="font-medium">{v}</span></div>
          ))}
          <div className="flex items-center justify-between rounded-xl bg-violet-50 p-3 ring-1 ring-violet-200">
            <div>
              <p className="flex items-center gap-1.5 font-medium text-violet-900"><Sparkles className="h-4 w-4" />Smart prising med AI</p>
              <p className="text-xs text-violet-900/70">Justerer pris daglig etter etterspørsel, sesong, arrangementer og konkurrenter.</p>
            </div>
            <Toggle on={smart} onChange={setSmart} label="Smart prising" />
          </div>
        </div>
      </Card>
    </div>
  );
}

function ChannelsTab({ id }: { id: string }) {
  const { getProperty } = useData();
  const p = getProperty(id);
  const all: ChannelId[] = ["airbnb", "booking", "vrbo", "expedia", "google", "direct"];
  return (
    <Card>
      <CardHeader title="Tilkoblede kanaler" subtitle="Priser, tilgjengelighet og bookinger synkes automatisk" />
      <ul className="divide-y divide-sand-100 px-5 pb-3">
        {all.map((c) => {
          const on = p.channels.includes(c);
          return (
            <li key={c} className="flex flex-wrap items-center gap-4 py-4">
              <ChannelIcon channel={c} size={40} />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{channelName(c)}</p>
                <p className="text-xs text-muted">{on ? `Annonse-ID ${(Math.abs(hash(p.id + c)) % 90000000) + 10000000} · Sist synket for 2 min siden` : "Ikke tilkoblet"}</p>
              </div>
              {on ? (
                <>
                  <Badge tone="green"><RefreshCw className="h-3 w-3" />Synk aktiv</Badge>
                  <span className="text-xs text-muted">Påslag {c === "booking" ? "+15 %" : c === "expedia" ? "+18 %" : "0 %"}</span>
                  <Button size="sm"><ExternalLink className="h-3.5 w-3.5" />Åpne</Button>
                </>
              ) : (
                <Button size="sm" variant="primary">Koble til</Button>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function hash(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return h;
}

function ListingTab({ id }: { id: string }) {
  const { getProperty } = useData();
  const p = getProperty(id);
  const ai = useAi("listing");
  const [copied, setCopied] = useState(false);
  const score = 72;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card>
        <CardHeader
          title="Annonsetekst"
          subtitle="Samme tekst tilpasses hver kanal automatisk"
          action={<Button variant="ai" size="sm" disabled={ai.loading} onClick={() => ai.run({ property: p, language: "nb", tone: "varm", channel: "airbnb" })}><Sparkles className="h-3.5 w-3.5" />{ai.loading ? "Skriver …" : "Forbedre med AI"}</Button>}
        />
        <div className="space-y-4 px-5 pb-5">
          <label className="block"><span className="text-xs font-medium text-muted">Tittel</span><input defaultValue={p.name} className="mt-1 h-10 w-full rounded-xl px-3 text-sm ring-1 ring-sand-300" /></label>
          <label className="block"><span className="text-xs font-medium text-muted">Beskrivelse</span><textarea defaultValue={p.description} rows={5} className="mt-1 w-full rounded-xl p-3 text-sm ring-1 ring-sand-300" /></label>
          {ai.result && (
            <div className="rounded-2xl bg-violet-50 p-4 ring-1 ring-violet-200">
              <div className="mb-2 flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-violet-900"><Sparkles className="h-4 w-4" />AI-forslag</p>
                <button onClick={() => { void navigator.clipboard?.writeText(ai.result!.text); setCopied(true); }} className="flex items-center gap-1 text-xs text-violet-800">
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{copied ? "Kopiert" : "Kopier"}
                </button>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-violet-950/85">{ai.result.text}</p>
              <div className="mt-3 flex gap-2"><Button size="sm" variant="primary">Bruk på alle kanaler</Button><Button size="sm">Bare Airbnb</Button></div>
            </div>
          )}
        </div>
      </Card>
      <Card className="p-5">
        <p className="text-sm font-semibold">Annonsekvalitet</p>
        <p className="mt-3 text-4xl font-semibold text-fjord-700">{score}<span className="text-lg text-muted">/100</span></p>
        <Progress value={score} className="mt-2" />
        <ul className="mt-4 space-y-2 text-sm">
          <li className="flex gap-2"><Check className="h-4 w-4 text-emerald-500" />25+ bilder i høy oppløsning</li>
          <li className="flex gap-2"><Check className="h-4 w-4 text-emerald-500" />Alle fasiliteter er fylt ut</li>
          <li className="flex gap-2 text-muted"><span className="w-4 text-center">!</span>Tittelen mangler nøkkelord som «badstue» og «fjordutsikt»</li>
          <li className="flex gap-2 text-muted"><span className="w-4 text-center">!</span>Ingen engelsk og tysk oversettelse</li>
        </ul>
      </Card>
    </div>
  );
}

function GuideTab({ id }: { id: string }) {
  const { getProperty } = useData();
  const p = getProperty(id);
  const sections = [
    { t: "Ankomst", c: `Innsjekk fra ${p.checkInTime}. Parker på gårdsplassen. Dørkoden får du på SMS dagen før.` },
    { t: "Wi-Fi", c: "Nettverk: Fjordly-Gjest · Passord sendes sammen med dørkoden." },
    { t: "Badstue og peis", c: "Ved ligger i vedskjulet. Badstua bruker ca. 45 min på å bli varm." },
    { t: "Søppel og kildesortering", c: "Restavfall, papir og plast i bodene ved veien. Matavfall i brun pose." },
    { t: "Utsjekk", c: `Utsjekk innen ${p.checkOutTime}. Start oppvaskmaskinen og lås døra bak deg.` },
    { t: "Lokale tips", c: "Fjordcruise fra kaia kl 10, bakeriet i sentrum har Vestlandets beste skillingsboller." },
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card>
        <CardHeader title="Digital gjesteguide" subtitle="Sendes automatisk 3 dager før ankomst, oversatt til gjestens språk" icon={<BookOpen className="h-4 w-4 text-fjord-500" />} action={<Link href={`/app/guidebok/${id}`} className="text-xs font-medium text-fjord-600 hover:underline">Rediger guiden →</Link>} />
        <div className="grid gap-3 px-5 pb-5 md:grid-cols-2">
          {sections.map((s) => (
            <div key={s.t} className="rounded-2xl bg-sand-50 p-4 ring-1 ring-sand-200">
              <p className="text-sm font-semibold">{s.t}</p>
              <p className="mt-1 text-sm text-ink/75">{s.c}</p>
            </div>
          ))}
        </div>
      </Card>
      <div className="mx-auto w-[300px] rounded-[2.5rem] bg-ink p-3 shadow-2xl">
        <div className="overflow-hidden rounded-[2rem] bg-white">
          <Photo src={img(p.images[0], 600)} alt="" className="h-36 w-full" />
          <div className="p-4">
            <p className="text-xs text-muted">Velkommen til</p>
            <p className="font-display text-lg font-semibold">{p.name}</p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              {["🔑 Dørkode", "📶 Wi-Fi", "🧖 Badstue", "🗺️ Tips"].map((x) => <div key={x} className="rounded-xl bg-sand-50 p-3 ring-1 ring-sand-200">{x}</div>)}
            </div>
            <p className="mt-3 text-center text-[10px] text-muted">guide.fjordly.no/{p.nickname.toLowerCase()}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

