"use client";
import Link from "next/link";
import { features } from "@/lib/features";
import { useMemo, useState } from "react";
import { Bell, Check, Code2, Search } from "lucide-react";
import clsx from "clsx";
import { Badge, Button, Card, PageHeader, Tabs } from "@/components/app/ui";

type Status = "connected" | "available" | "planned";
interface Integration {
  id: string;
  name: string;
  category: string;
  text: string;
  status: Status;
  href?: string;
  nordic?: boolean;
  color: string;
}

const HIDDEN = new Set([...(features.vipps ? [] : ["vipps", "swish"]), ...(features.idCheck ? [] : ["bankid"])]);

const ALL_RAW: Integration[] = [
  { id: "ical", name: "iCal-kalendere", category: "Kanaler", text: "Synk bookinger med Airbnb, Booking.com, Vrbo og FINN via kalenderlenke.", status: "connected", href: "/app/kanaler", color: "#23716c" },
  { id: "channex", name: "Channex", category: "Kanaler", text: "Direkte API mot Airbnb, Booking.com og Expedia: priser, tilgjengelighet og meldinger.", status: "available", href: "/app/kanaler", color: "#1f6feb" },
  { id: "gvr", name: "Google Vacation Rentals", category: "Kanaler", text: "Vis eiendommene dine i Google-søk med lenke til din egen bookingside.", status: "planned", color: "#4285f4" },
  { id: "vipps", name: "Vipps MobilePay", category: "Betaling", text: "Gjestene betaler med Vipps i Norge og MobilePay i Danmark og Finland.", status: "connected", href: "/app/innstillinger/betaling", nordic: true, color: "#ff5b24" },
  { id: "stripe", name: "Stripe", category: "Betaling", text: "Kort, Apple Pay og Google Pay. Pengene går rett til din konto.", status: "available", href: "/app/innstillinger/betaling", color: "#635bff" },
  { id: "swish", name: "Swish", category: "Betaling", text: "Betaling for svenske gjester, vises først når prisen er i SEK.", status: "available", href: "/app/innstillinger/betaling", nordic: true, color: "#2ea44f" },
  { id: "fiken", name: "Fiken", category: "Regnskap", text: "Eksporter bilag for overnatting, provisjon, mva og eieroppgjør.", status: "connected", href: "/app/okonomi", nordic: true, color: "#3b7a57" },
  { id: "tripletex", name: "Tripletex", category: "Regnskap", text: "Bilagsimport med riktige kontoer og mva-koder.", status: "available", href: "/app/okonomi", nordic: true, color: "#00377b" },
  { id: "poweroffice", name: "PowerOffice Go", category: "Regnskap", text: "Automatisk overføring av bilag hver natt.", status: "planned", nordic: true, color: "#e5007d" },
  { id: "fortnox", name: "Fortnox", category: "Regnskap", text: "Regnskap for svenske utleiere.", status: "planned", nordic: true, color: "#00a650" },
  { id: "economic", name: "e-conomic", category: "Regnskap", text: "Regnskap for danske utleiere.", status: "planned", nordic: true, color: "#1a1a1a" },
  { id: "procountor", name: "Procountor", category: "Regnskap", text: "Regnskap for finske utleiere.", status: "planned", nordic: true, color: "#0067b1" },
  { id: "seam", name: "Seam (igloohome, Yale, Glue)", category: "Smartlås", text: "Egen dørkode per booking og per vask, sendt automatisk.", status: "connected", href: "/app/smartlas", color: "#111827" },
  { id: "nuki", name: "Nuki", category: "Smartlås", text: "Koder og digitale nøkler for Nuki-låser.", status: "available", href: "/app/smartlas", color: "#ff8800" },
  { id: "bankid", name: "BankID og MitID", category: "Gjestesikkerhet", text: "Gjesten bekrefter identitet før dørkoden sendes.", status: "available", href: "/app/id-verifisering", nordic: true, color: "#39134c" },
  { id: "minut", name: "Minut", category: "Gjestesikkerhet", text: "Støy- og bevegelsessensor som varsler før naboene klager.", status: "planned", nordic: true, color: "#2d2d2d" },
  { id: "pricelabs", name: "PriceLabs", category: "Prising", text: "Markedsbasert prising som oppdaterer kalenderen hver dag.", status: "planned", color: "#1e88e5" },
  { id: "wheelhouse", name: "Wheelhouse", category: "Prising", text: "Prisforslag basert på data fra lignende utleieobjekter.", status: "planned", color: "#00b386" },
  { id: "claude", name: "Fjordly AI", category: "Kommunikasjon", text: "Svarer gjester, oversetter og lager oppgaver fra meldinger.", status: "connected", href: "/app/ai", color: "#7c5cff" },
  { id: "sms", name: "SMS", category: "Kommunikasjon", text: "Send dørkode og påminnelser på SMS til norske og utenlandske numre.", status: "available", href: "/app/automatisering", color: "#0f3d3e" },
  { id: "mailchimp", name: "Mailchimp", category: "Kommunikasjon", text: "Send nyhetsbrev og tilbud til tidligere gjester.", status: "planned", color: "#ffe01b" },
  { id: "zapier", name: "Zapier og Make", category: "Utviklere", text: "Koble til over 6 000 apper uten kode.", status: "planned", color: "#ff4f00" },
  { id: "api", name: "API og webhooks", category: "Utviklere", text: "Full REST-API for bookinger, kalender, priser og gjester.", status: "available", href: "/app/innstillinger", color: "#0b2c2d" },
];
const ALL = ALL_RAW.filter((x) => !HIDDEN.has(x.id));

const STATUS: Record<Status, { label: string; tone: "green" | "blue" | "neutral" }> = {
  connected: { label: "Koblet til", tone: "green" },
  available: { label: "Klar til bruk", tone: "blue" },
  planned: { label: "Kommer", tone: "neutral" },
};

export default function IntegrationsPage() {
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"all" | Status>("all");
  const [cat, setCat] = useState("Alle");
  const [notify, setNotify] = useState<string[]>([]);
  const cats = ["Alle", ...new Set(ALL.map((i) => i.category))];
  const list = useMemo(
    () =>
      ALL.filter(
        (i) =>
          (tab === "all" || i.status === tab) &&
          (cat === "Alle" || i.category === cat) &&
          (!q || (i.name + i.text + i.category).toLowerCase().includes(q.toLowerCase())),
      ),
    [q, tab, cat],
  );
  const count = (s: Status) => ALL.filter((i) => i.status === s).length;

  return (
    <div>
      <PageHeader title="Integrasjoner" subtitle="Koble Fjordly til betaling, regnskap, låser og verktøyene du allerede bruker." />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "all", label: "Alle", count: ALL.length },
            { id: "connected", label: "Koblet til", count: count("connected") },
            { id: "available", label: "Klar til bruk", count: count("available") },
            { id: "planned", label: "Kommer", count: count("planned") },
          ]}
        />
        <div className="flex h-9 min-w-[220px] flex-1 items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-sand-300 sm:max-w-xs">
          <Search className="h-4 w-4 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Søk etter integrasjon" className="w-full bg-transparent text-sm outline-none" />
        </div>
      </div>
      <div className="mb-5 flex flex-wrap gap-1.5">
        {cats.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={clsx("rounded-full px-3 py-1 text-xs font-medium ring-1 cursor-pointer", cat === c ? "bg-fjord-800 text-white ring-fjord-800" : "bg-white text-muted ring-sand-300 hover:text-ink")}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((i) => (
          <Card key={i.id} className="flex flex-col p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white" style={{ background: i.color, color: i.color === "#ffe01b" ? "#111" : "#fff" }}>
                {i.name.slice(0, 1)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{i.name}</p>
                <p className="text-xs text-muted">{i.category}{i.nordic ? " · Nordisk" : ""}</p>
              </div>
              <Badge tone={STATUS[i.status].tone}>{i.status === "connected" && <Check className="h-3 w-3" />}{STATUS[i.status].label}</Badge>
            </div>
            <p className="mt-3 flex-1 text-sm text-muted">{i.text}</p>
            <div className="mt-4">
              {i.status === "planned" ? (
                <Button size="sm" variant={notify.includes(i.id) ? "ghost" : "secondary"} onClick={() => setNotify(notify.includes(i.id) ? notify.filter((x) => x !== i.id) : [...notify, i.id])}>
                  <Bell className="h-3.5 w-3.5" />{notify.includes(i.id) ? "Du får beskjed" : "Gi meg beskjed"}
                </Button>
              ) : (
                <Link href={i.href ?? "#"}>
                  <Button size="sm" variant={i.status === "connected" ? "secondary" : "primary"}>{i.status === "connected" ? "Innstillinger" : "Koble til"}</Button>
                </Link>
              )}
            </div>
          </Card>
        ))}
      </div>
      {list.length === 0 && <p className="py-16 text-center text-sm text-muted">Ingen integrasjoner passer søket.</p>}

      <Card className="mt-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <Code2 className="h-6 w-6 text-fjord-500" />
        <div className="flex-1">
          <p className="font-medium">Savner du noe?</p>
          <p className="text-sm text-muted">Bruk API-et og webhooks til å bygge din egen kobling, eller fortell oss hva du trenger.</p>
        </div>
        <Link href="/app/innstillinger"><Button>API-nøkler</Button></Link>
      </Card>
    </div>
  );
}
