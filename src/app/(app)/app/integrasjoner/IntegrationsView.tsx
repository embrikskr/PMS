"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import clsx from "clsx";
import { Badge, Button, Card, PageHeader, Tabs } from "@/components/app/ui";
import { company } from "@/lib/company";
import { useAppT } from "@/components/app/AppI18n";
import { integrationDetailText, integrationsText, type IntegrationsText } from "@/i18n/messages/app/integrations";
import type { IntegrationState, IntegrationStatuses } from "./status";

type Group = "live" | "soon";
type Category = keyof IntegrationsText["categories"];
type ItemId = keyof IntegrationsText["items"];
interface Integration {
  id: ItemId;
  category: Category;
  /** Nøkkel i statusene fra serveren. Uten nøkkel: fast merkelapp (CSV-eksport). */
  statusKey?: keyof IntegrationStatuses;
  href?: string;
  color: string;
}

/** Bare det som finnes i produktet i dag. Alt annet ligger under «Kommer snart». */
const AVAILABLE: Integration[] = [
  { id: "ical", category: "channels", statusKey: "ical", href: "/app/kanaler", color: "#23716c" },
  { id: "channex", category: "channels", statusKey: "channex", href: "/app/kanaler", color: "#1f6feb" },
  { id: "stripe", category: "payment", statusKey: "stripe", href: "/app/innstillinger/betaling", color: "#635bff" },
  { id: "email", category: "communication", statusKey: "email", href: "/app/automatisering", color: "#0f3d3e" },
  { id: "ai", category: "communication", statusKey: "ai", href: "/app/ai", color: "#22426d" },
  { id: "fiken", category: "accounting", href: "/app/okonomi", color: "#3b7a57" },
  { id: "tripletex", category: "accounting", href: "/app/okonomi", color: "#00377b" },
  { id: "seam", category: "locks", statusKey: "seam", href: "/app/smartlas", color: "#111827" },
  { id: "nuki", category: "locks", statusKey: "nuki", href: "/app/smartlas", color: "#ff8800" },
  { id: "api", category: "developers", href: "/app/innstillinger/api", color: "#0b2c2d" },
];

/** `name` er merkenavn; den siste får navn fra tekstfilen. */
const SOON: { id: string; name?: string; category: Category; color: string }[] = [
  { id: "gvr", name: "Google Vacation Rentals", category: "channels", color: "#4285f4" },
  { id: "poweroffice", name: "PowerOffice Go", category: "accounting", color: "#e5007d" },
  { id: "fortnox", name: "Fortnox", category: "accounting", color: "#00a650" },
  { id: "economic", name: "e-conomic", category: "accounting", color: "#1a1a1a" },
  { id: "procountor", name: "Procountor", category: "accounting", color: "#0067b1" },
  { id: "minut", name: "Minut", category: "guestSafety", color: "#2d2d2d" },
  { id: "pricelabs", name: "PriceLabs", category: "pricing", color: "#1e88e5" },
  { id: "wheelhouse", name: "Wheelhouse", category: "pricing", color: "#00b386" },
  { id: "zapier", category: "developers", color: "#ff4f00" },
];

const TONE: Record<IntegrationState, "green" | "amber" | "neutral"> = { connected: "green", action: "amber", off: "neutral", demo: "neutral" };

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
  const { locale } = useAppT();
  const t = integrationsText[locale];
  const match = (x: { name: string; category: string; text?: string }) => !q || (x.name + (x.text ?? "") + x.category).toLowerCase().includes(q.toLowerCase());
  const available = useMemo(
    () =>
      AVAILABLE.map((i) => {
        const item = t.items[i.id];
        return { ...i, name: typeof item.name === "function" ? item.name(company.product) : item.name, text: item.text, cta: item.cta, categoryLabel: t.categories[i.category] };
      }).filter((i) => match({ name: i.name, text: i.text, category: i.categoryLabel })),
    [q, t], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const soon = useMemo(
    () =>
      SOON.map((i) => ({ ...i, name: i.name ?? t.soon[i.id as keyof IntegrationsText["soon"]], categoryLabel: t.categories[i.category] })).filter((i) =>
        match({ name: i.name, category: i.categoryLabel }),
      ),
    [q, t], // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <div>
      <PageHeader title={t.title} translated />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "all", label: t.tabs.all, count: AVAILABLE.length + SOON.length },
            { id: "live", label: t.tabs.live, count: AVAILABLE.length },
            { id: "soon", label: t.tabs.soon, count: SOON.length },
          ]}
        />
        <div className="flex h-9 min-w-[220px] flex-1 items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-sand-300 sm:max-w-xs">
          <Search className="h-4 w-4 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} aria-label={t.search} className="w-full bg-transparent text-sm outline-none" />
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
                    <p className="text-xs text-muted">{i.categoryLabel}</p>
                  </div>
                  {s ? (
                    comingSoon ? <Badge>{t.comingSoon}</Badge> : <Badge tone={TONE[s.state]}>{s.state === "connected" && <Check className="h-3 w-3" />}{t.state[s.state]}</Badge>
                  ) : i.id !== "api" && (
                    <Badge tone="blue">{t.csvExport}</Badge>
                  )}
                </div>
                <p className="mt-3 text-sm text-muted">{i.text}</p>
                <p className={clsx("mt-2 flex-1 text-xs", s?.state === "action" ? "text-sol-600" : "text-muted")}>{s ? integrationDetailText(t, s.detail) : i.id !== "api" && t.csvDetail}</p>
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
          {tab === "all" && <h2 className="mb-3 mt-8 text-[15px] font-semibold text-ink">{t.comingSoon}</h2>}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {soon.map((i) => (
              <Card key={i.id} className="flex items-center gap-3 p-4">
                <Logo name={i.name} color={i.color} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{i.name}</p>
                  <p className="text-xs text-muted">{i.categoryLabel}</p>
                </div>
                <Badge>{t.comingSoon}</Badge>
              </Card>
            ))}
          </div>
        </>
      )}
      {available.length + soon.length === 0 && <p className="py-16 text-center text-sm text-muted">{t.noMatch}</p>}
    </div>
  );
}
