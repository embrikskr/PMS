"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import clsx from "clsx";
import { Badge, Button, Card, PageHeader, Tabs } from "@/components/app/ui";
import { company } from "@/lib/company";
import type { IntegrationState, IntegrationStatuses } from "./status";

type Group = "live" | "soon";
interface Integration {
  id: string;
  name: string;
  category: string;
  text: string;
  /** Nøkkel i statusene fra serveren. Uten nøkkel: fast merkelapp. */
  statusKey?: keyof IntegrationStatuses;
  /** Fast merkelapp for det som virker uten oppsett (f.eks. CSV-eksport). */
  fixed?: { label: string; detail: string };
  href?: string;
  cta?: string;
  color: string;
}

/** Bare det som finnes i produktet i dag. Alt annet ligger under «Kommer snart». */
const AVAILABLE: Integration[] = [
  { id: "ical", name: "Kalendersynk (iCal)", category: "Kanaler", text: "Synk bookinger og sperringer med Airbnb, Booking.com, Vrbo og FINN via kalenderlenke.", statusKey: "ical", href: "/app/kanaler", cta: "Åpne Kanaler", color: "#23716c" },
  { id: "channex", name: "Channex", category: "Kanaler", text: "Direkte kobling mot bookingkanalene for priser, tilgjengelighet, meldinger og anmeldelser.", statusKey: "channex", href: "/app/kanaler", cta: "Åpne Kanaler", color: "#1f6feb" },
  { id: "stripe", name: "Stripe", category: "Betaling", text: "Kortbetaling fra gjester. Pengene går til din egen Stripe-konto.", statusKey: "stripe", href: "/app/innstillinger/betaling", cta: "Betalingsoppsett", color: "#635bff" },
  { id: "email", name: "E-post til gjester", category: "Kommunikasjon", text: "Bekreftelser, påminnelser og automatiske meldinger på e-post.", statusKey: "email", href: "/app/automatisering", cta: "Åpne Automatisering", color: "#0f3d3e" },
  { id: "ai", name: `${company.product} AI`, category: "Kommunikasjon", text: "Svarutkast til gjester, oversettelse og forslag. Du godkjenner selv.", statusKey: "ai", href: "/app/ai", cta: "Åpne AI", color: "#255fac" },
  { id: "fiken", name: "Fiken", category: "Regnskap", text: "Last ned bilag som CSV fra Økonomi og importer dem i Fiken.", fixed: { label: "CSV-eksport", detail: "Ingen direkte kobling. Eksporten lager du selv under Økonomi." }, href: "/app/okonomi", cta: "Gå til Økonomi", color: "#3b7a57" },
  { id: "tripletex", name: "Tripletex", category: "Regnskap", text: "Last ned bilag som CSV fra Økonomi og importer dem i Tripletex.", fixed: { label: "CSV-eksport", detail: "Ingen direkte kobling. Eksporten lager du selv under Økonomi." }, href: "/app/okonomi", cta: "Gå til Økonomi", color: "#00377b" },
  { id: "seam", name: "Seam (igloohome, Yale, Glue)", category: "Smartlås", text: "Egen dørkode per booking, laget fra bookingen.", statusKey: "seam", href: "/app/smartlas", cta: "Åpne Smartlås", color: "#111827" },
  { id: "nuki", name: "Nuki", category: "Smartlås", text: "Koder for Nuki-låser.", statusKey: "nuki", href: "/app/smartlas", cta: "Åpne Smartlås", color: "#ff8800" },
];

const SOON: { id: string; name: string; category: string; color: string }[] = [
  { id: "gvr", name: "Google Vacation Rentals", category: "Kanaler", color: "#4285f4" },
  { id: "poweroffice", name: "PowerOffice Go", category: "Regnskap", color: "#e5007d" },
  { id: "fortnox", name: "Fortnox", category: "Regnskap", color: "#00a650" },
  { id: "economic", name: "e-conomic", category: "Regnskap", color: "#1a1a1a" },
  { id: "procountor", name: "Procountor", category: "Regnskap", color: "#0067b1" },
  { id: "minut", name: "Minut", category: "Gjestesikkerhet", color: "#2d2d2d" },
  { id: "pricelabs", name: "PriceLabs", category: "Prising", color: "#1e88e5" },
  { id: "wheelhouse", name: "Wheelhouse", category: "Prising", color: "#00b386" },
  { id: "zapier", name: "Zapier og Make", category: "Utviklere", color: "#ff4f00" },
  { id: "api", name: "API og webhooks", category: "Utviklere", color: "#0b2c2d" },
];

const STATE: Record<IntegrationState, { label: string; tone: "green" | "amber" | "neutral" }> = {
  connected: { label: "Tilkoblet", tone: "green" },
  action: { label: "Ikke tilkoblet", tone: "amber" },
  off: { label: "Ikke satt opp", tone: "neutral" },
  demo: { label: "Demo", tone: "neutral" },
};

function Logo({ name, color }: { name: string; color: string }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white" style={{ background: color }}>
      {name.slice(0, 1)}
    </span>
  );
}

export function IntegrationsView({ status }: { status: IntegrationStatuses }) {
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"all" | Group>("all");
  const match = (x: { name: string; category: string; text?: string }) => !q || (x.name + (x.text ?? "") + x.category).toLowerCase().includes(q.toLowerCase());
  const available = useMemo(() => AVAILABLE.filter(match), [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const soon = useMemo(() => SOON.filter(match), [q]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <PageHeader title="Integrasjoner" />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "all", label: "Alle", count: AVAILABLE.length + SOON.length },
            { id: "live", label: "Tilgjengelig nå", count: AVAILABLE.length },
            { id: "soon", label: "Kommer snart", count: SOON.length },
          ]}
        />
        <div className="flex h-9 min-w-[220px] flex-1 items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-sand-300 sm:max-w-xs">
          <Search className="h-4 w-4 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Søk etter integrasjon" aria-label="Søk etter integrasjon" className="w-full bg-transparent text-sm outline-none" />
        </div>
      </div>

      {tab !== "soon" && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {available.map((i) => {
            const s = i.statusKey ? status[i.statusKey] : null;
            const comingSoon = i.id === "channex" && s?.state === "off";
            return (
              <Card key={i.id} className="flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <Logo name={i.name} color={i.color} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{i.name}</p>
                    <p className="text-xs text-muted">{i.category}</p>
                  </div>
                  {s ? (
                    comingSoon ? <Badge>Kommer snart</Badge> : <Badge tone={STATE[s.state].tone}>{s.state === "connected" && <Check className="h-3 w-3" />}{STATE[s.state].label}</Badge>
                  ) : (
                    <Badge tone="blue">{i.fixed?.label}</Badge>
                  )}
                </div>
                <p className="mt-3 text-sm text-muted">{i.text}</p>
                <p className={clsx("mt-2 flex-1 text-xs", s?.state === "action" ? "text-sol-600" : "text-muted")}>{s ? s.detail : i.fixed?.detail}</p>
                {i.href && (
                  <div className="mt-4">
                    <Link href={i.href}>
                      <Button size="sm" variant={s?.state === "action" ? "primary" : "secondary"}>{i.cta}</Button>
                    </Link>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {tab !== "live" && soon.length > 0 && (
        <>
          {tab === "all" && <h2 className="mb-3 mt-8 text-[15px] font-semibold text-ink">Kommer snart</h2>}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {soon.map((i) => (
              <Card key={i.id} className="flex items-center gap-3 p-4">
                <Logo name={i.name} color={i.color} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{i.name}</p>
                  <p className="text-xs text-muted">{i.category}</p>
                </div>
                <Badge>Kommer snart</Badge>
              </Card>
            ))}
          </div>
        </>
      )}
      {available.length + soon.length === 0 && <p className="py-16 text-center text-sm text-muted">Ingen integrasjoner passer søket.</p>}
    </div>
  );
}
