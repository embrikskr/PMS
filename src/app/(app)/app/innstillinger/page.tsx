"use client";
import Link from "next/link";
import { features } from "@/lib/features";
import { useRouter } from "next/navigation";
import { useAppT } from "@/components/app/AppI18n";
import { saveLocale } from "@/i18n/client";
import { locales, localeNames, type Locale } from "@/i18n/config";
import { useState } from "react";
import clsx from "clsx";
import { Building2, Users, CreditCard, Bell, Languages, KeyRound, Receipt, Plus, Copy, Eye } from "lucide-react";
import { Avatar, Badge, Button, Card, CardHeader, PageHeader, Toggle } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { useData } from "@/lib/app/store";

const sections = [
  { id: "bedrift", label: "Bedrift", icon: Building2 },
  { id: "team", label: "Team og tilganger", icon: Users },
  { id: "betaling", label: "Betaling", icon: CreditCard },
  { id: "varsler", label: "Varsler", icon: Bell },
  { id: "sprak", label: "Språk og region", icon: Languages },
  { id: "api", label: "API og webhooks", icon: KeyRound },
  { id: "abonnement", label: "Abonnement", icon: Receipt },
] as const;
type S = (typeof sections)[number]["id"];

function Field({ label, value }: { label: string; value: string }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-muted">{label}</span>
      <input defaultValue={value} className="mt-1 h-10 w-full rounded-xl px-3 text-sm ring-1 ring-sand-300" />
    </label>
  );
}

export default function SettingsPage() {
  const { team } = useData();
  const [s, setS] = useState<S>("bedrift");
  return (
    <div>
      <PageHeader title="Innstillinger" />
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {sections.map((x) => (
            <button key={x.id} onClick={() => setS(x.id)} className={clsx("flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm cursor-pointer", s === x.id ? "bg-white font-medium shadow-sm ring-1 ring-sand-200" : "text-muted hover:bg-sand-100")}>
              <x.icon className="h-4 w-4" />{x.label}
            </button>
          ))}
        </nav>

        <div className="space-y-6">
          {s === "bedrift" && (
            <Card>
              <CardHeader title="Bedriftsopplysninger" subtitle="Vises på kvitteringer, fakturaer og bookingsiden" />
              <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
                <Field label="Firmanavn" value="Nordic Hosts AS" />
                <Field label="Organisasjonsnummer" value="912 345 678" />
                <Field label="Adresse" value="Strandkaien 2, 5013 Bergen" />
                <Field label="E-post for gjester" value="hei@nordichosts.no" />
                <Field label="Telefon" value="+47 55 00 00 00" />
                <Field label="MVA-registrert" value="Ja – 12 % på overnatting" />
              </div>
              <div className="border-t border-sand-200 px-5 py-3 text-right"><Button variant="primary">Lagre</Button></div>
            </Card>
          )}

          {s === "team" && (
            <Card>
              <CardHeader title="Team" subtitle="Gi renholdere, vaktmestere og eiere akkurat den tilgangen de trenger" action={<Link href="/app/innstillinger/team"><Button size="sm" variant="primary"><Plus className="h-3.5 w-3.5" />Inviter og styr roller</Button></Link>} />
              <ul className="divide-y divide-sand-100 px-5 pb-3">
                {team.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 py-3">
                    <Avatar name={m.name} color={m.avatar} size={36} />
                    <div className="flex-1"><p className="text-sm font-medium">{m.name}</p><p className="text-xs text-muted">{m.phone}</p></div>
                    <Badge tone={m.role.includes("admin") ? "fjord" : "neutral"}>{m.role}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {s === "betaling" && (
            <Card>
              <CardHeader title="Betalingsløsninger" subtitle="Penger går rett til din konto. Fjordly tar ingen andel." action={<Link href="/app/innstillinger/betaling"><Button size="sm">Administrer</Button></Link>} />
              <ul className="divide-y divide-sand-100 px-5 pb-3">
                {[
                  ...(features.vipps ? [{ i: <ChannelIcon channel="vipps" size={36} />, t: "Vipps MobilePay", s: "Tilkoblet · Nordic Hosts AS", on: true }] : []),
                  { i: <ChannelIcon channel="stripe" size={36} />, t: "Stripe (kort, Apple Pay, Google Pay)", s: "Tilkoblet · utbetaling hver 2. dag", on: true },
                  { i: <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[#ffb3c7] text-xs font-bold">K.</span>, t: "Klarna", s: "Ikke tilkoblet", on: false },
                ].map((x) => (
                  <li key={x.t} className="flex items-center gap-3 py-3">
                    {x.i}
                    <div className="flex-1"><p className="text-sm font-medium">{x.t}</p><p className="text-xs text-muted">{x.s}</p></div>
                    {x.on ? <Badge tone="green">Aktiv</Badge> : <Button size="sm">Koble til</Button>}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {s === "varsler" && (
            <Card>
              <CardHeader title="Varsler" />
              <ul className="divide-y divide-sand-100 px-5 pb-3 text-sm">
                {["Ny booking", "Avbestilling", "Ny melding som AI ikke kan svare på", "Dårlig anmeldelse (3 eller lavere)", "Dobbeltbooking oppdaget", "Daglig brief kl 07:00", "Vask ikke ferdig 1 t før innsjekk"].map((n, i) => (
                  <li key={n} className="flex items-center justify-between py-3"><span>{n}</span><div className="flex items-center gap-4 text-xs text-muted"><span className="flex items-center gap-2">E-post <Toggle on={i < 5} label={`${n} e-post`} /></span><span className="flex items-center gap-2">SMS/push <Toggle on={i !== 5} label={`${n} push`} /></span></div></li>
                ))}
              </ul>
            </Card>
          )}

          {s === "sprak" && (
            <Card>
              <CardHeader title="Språk og region" />
              <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
                <DashboardLanguage />
                <label className="block"><span className="text-xs font-medium text-muted">Valuta</span><select className="mt-1 h-10 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300"><option>NOK – norske kroner</option><option>SEK</option><option>DKK</option><option>EUR</option></select></label>
                <label className="block"><span className="text-xs font-medium text-muted">Tidssone</span><select className="mt-1 h-10 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300"><option>Europe/Oslo</option><option>Europe/Stockholm</option><option>Europe/Copenhagen</option></select></label>
                <label className="block"><span className="text-xs font-medium text-muted">Gjestemeldinger</span><select className="mt-1 h-10 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300"><option>Automatisk på gjestens språk</option><option>Alltid engelsk</option></select></label>
              </div>
            </Card>
          )}

          {s === "api" && (
            <>
              <Card>
                <CardHeader title="API-nøkler" subtitle="Full REST-API for bookinger, kalender, priser og gjester" action={<Button size="sm" variant="primary"><Plus className="h-3.5 w-3.5" />Ny nøkkel</Button>} />
                <ul className="space-y-2 px-5 pb-5">
                  {[["Produksjon", "fj_live_••••••••3f9a", "Les og skriv"], ["Regnskap (Fiken)", "fj_live_••••••••a12c", "Bare les"]].map(([n, k, sc]) => (
                    <li key={n} className="flex items-center gap-3 rounded-xl bg-sand-50 p-3 text-sm ring-1 ring-sand-200">
                      <span className="w-36 font-medium">{n}</span>
                      <code className="flex-1 text-xs text-muted">{k}</code>
                      <Badge>{sc}</Badge>
                      <Eye className="h-4 w-4 cursor-pointer text-muted" /><Copy className="h-4 w-4 cursor-pointer text-muted" />
                    </li>
                  ))}
                </ul>
              </Card>
              <Card>
                <CardHeader title="Webhooks" subtitle="Få beskjed i ditt eget system når noe skjer" />
                <ul className="space-y-2 px-5 pb-5 text-sm">
                  <li className="flex items-center gap-3 rounded-xl bg-sand-50 p-3 ring-1 ring-sand-200"><code className="flex-1 truncate text-xs">https://hooks.nordichosts.no/fjordly</code><Badge tone="blue">booking.created</Badge><Badge tone="blue">booking.cancelled</Badge><Badge tone="green">200 OK</Badge></li>
                </ul>
              </Card>
            </>
          )}

          {s === "abonnement" && (
            <Card className="p-6">
              <p className="font-display text-xl font-semibold">Abonnement og fakturaer</p>
              <p className="mt-1 text-sm text-muted">Se planen din, bytt plan og last ned fakturaer.</p>
              <Link href="/app/abonnement"><Button variant="primary" className="mt-4">Gå til abonnement</Button></Link>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function DashboardLanguage() {
  const { locale } = useAppT();
  const router = useRouter();
  return (
    <label className="block">
      <span className="text-xs font-medium text-muted">Språk i dashboardet</span>
      <select
        value={locale}
        onChange={(e) => {
          saveLocale(e.target.value as Locale);
          router.refresh();
        }}
        className="mt-1 h-10 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300"
      >
        {locales.map((l) => (
          <option key={l} value={l}>
            {localeNames[l]}
          </option>
        ))}
      </select>
    </label>
  );
}
