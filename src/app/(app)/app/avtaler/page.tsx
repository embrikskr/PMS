"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { addDays, differenceInCalendarDays } from "date-fns";
import { FilePen, FileText, Send, ShieldCheck, Wallet } from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader, Tabs, Toggle } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { d, kr, range } from "@/lib/app/format";
import { useData } from "@/lib/app/store";

type DepositStatus = "none" | "held" | "released" | "charged";
type SignStatus = "not_sent" | "sent" | "signed";

const DEP: Record<DepositStatus, { label: string; tone: "neutral" | "blue" | "green" | "red" }> = {
  none: { label: "Ikke reservert", tone: "neutral" },
  held: { label: "Reservert på kort", tone: "blue" },
  released: { label: "Frigitt", tone: "green" },
  charged: { label: "Trukket", tone: "red" },
};
const SIGN: Record<SignStatus, { label: string; tone: "neutral" | "amber" | "green" }> = {
  not_sent: { label: "Ikke sendt", tone: "neutral" },
  sent: { label: "Venter på signatur", tone: "amber" },
  signed: { label: "Signert", tone: "green" },
};

/** Fast demostatus ut fra booking-id, så siden ser lik ut hver gang. */
const pick = <T,>(id: string, xs: T[]) => xs[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % xs.length];

export default function AgreementsPage() {
  const { activeBookings, today, getProperty, guestFor, properties } = useData();
  const [tab, setTab] = useState<"deposit" | "contract">("deposit");
  const [dep, setDep] = useState<Record<string, DepositStatus>>({});
  const [sign, setSign] = useState<Record<string, SignStatus>>({});
  const [settings, setSettings] = useState(() =>
    Object.fromEntries(properties.map((p) => [p.id, { on: p.type === "Hytte" || p.type === "Lodge", amount: p.type === "Leilighet" ? 2000 : 3000 }])),
  );
  const [contractOn, setContractOn] = useState({ longStays: true, all: false });

  const list = useMemo(
    () =>
      activeBookings
        .filter((b) => (b.kind ?? "reservation") === "reservation" && differenceInCalendarDays(b.checkOut, today) >= -7 && differenceInCalendarDays(b.checkIn, today) <= 30)
        .sort((a, b) => +a.checkIn - +b.checkIn),
    [activeBookings, today],
  );

  const depStatus = (id: string, checkIn: Date, checkOut: Date): DepositStatus => {
    if (dep[id]) return dep[id];
    if (checkOut < today) return pick(id, ["released", "released", "released", "charged"]);
    if (differenceInCalendarDays(checkIn, today) <= 2) return "held";
    return "none";
  };
  const signStatus = (id: string, nights: number): SignStatus => sign[id] ?? (nights >= 7 ? pick(id, ["signed", "sent"]) : pick(id, ["signed", "signed", "sent", "not_sent"]));

  return (
    <div>
      <PageHeader title="Avtaler og depositum" subtitle="Reserver depositum på gjestens kort og få leieavtalen signert før innsjekk." />
      <Tabs
        className="mb-5"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "deposit", label: <><Wallet className="h-3.5 w-3.5" />Depositum</> },
          { id: "contract", label: <><FilePen className="h-3.5 w-3.5" />Leieavtaler</> },
        ]}
      />

      {tab === "deposit" ? (
        <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
          <Card>
            <CardHeader title="Bookinger" subtitle="Beløpet reserveres 2 dager før ankomst og frigis 3 dager etter utsjekk hvis alt er i orden" />
            <ul className="divide-y divide-sand-100 border-t border-sand-200">
              {list.map((b) => {
                const p = getProperty(b.propertyId);
                const s = settings[p.id];
                const st = depStatus(b.id, b.checkIn, b.checkOut);
                return (
                  <li key={b.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                    <ChannelIcon channel={b.channel} size={20} />
                    <div className="min-w-0 flex-1">
                      <Link href={`/app/bookinger/${b.id}`} className="font-medium hover:underline">{guestFor(b).name}</Link>
                      <p className="text-xs text-muted">{p.nickname} · {range(b.checkIn, b.checkOut)}</p>
                    </div>
                    {s?.on ? (
                      <>
                        <span className="w-20 text-right tabular-nums">{kr(s.amount)}</span>
                        <Badge tone={DEP[st].tone}>{DEP[st].label}</Badge>
                        {st === "none" && <Button size="sm" onClick={() => setDep({ ...dep, [b.id]: "held" })}>Reserver nå</Button>}
                        {st === "held" && b.checkOut <= addDays(today, 1) && (
                          <>
                            <Button size="sm" onClick={() => setDep({ ...dep, [b.id]: "released" })}>Frigi</Button>
                            <Button size="sm" variant="ghost" onClick={() => setDep({ ...dep, [b.id]: "charged" })}>Trekk</Button>
                          </>
                        )}
                      </>
                    ) : (
                      <span className="text-xs text-muted">Depositum er av for {p.nickname}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card className="h-fit">
            <CardHeader title="Depositum per eiendom" icon={<ShieldCheck className="h-4 w-4 text-fjord-500" />} />
            <ul className="space-y-3 px-5 pb-5">
              {properties.map((p) => (
                <li key={p.id} className="flex items-center gap-3 text-sm">
                  <span className="flex-1 truncate">{p.nickname}</span>
                  <input
                    type="number"
                    step={500}
                    value={settings[p.id].amount}
                    onChange={(e) => setSettings({ ...settings, [p.id]: { ...settings[p.id], amount: Number(e.target.value) } })}
                    className="h-8 w-24 rounded-lg bg-white px-2 text-right text-sm tabular-nums ring-1 ring-sand-300 outline-none"
                    aria-label={`Depositum for ${p.nickname}`}
                  />
                  <Toggle on={settings[p.id].on} label={`Depositum for ${p.nickname}`} onChange={(v) => setSettings({ ...settings, [p.id]: { ...settings[p.id], on: v } })} />
                </li>
              ))}
            </ul>
            <p className="border-t border-sand-200 px-5 py-3 text-xs text-muted">Pengene trekkes ikke, de holdes bare av på kortet via Stripe. Kortreservasjoner varer i opptil 7 dager, så lange opphold får ny reservasjon automatisk.</p>
          </Card>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
          <Card>
            <CardHeader title="Signering" subtitle="Gjesten signerer med BankID eller med navn og e-post i gjesteportalen" />
            <ul className="divide-y divide-sand-100 border-t border-sand-200">
              {list.filter((b) => b.checkOut >= today).map((b) => {
                const st = signStatus(b.id, b.nights);
                return (
                  <li key={b.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                    <FileText className="h-4 w-4 text-muted" />
                    <div className="min-w-0 flex-1">
                      <Link href={`/app/bookinger/${b.id}`} className="font-medium hover:underline">{guestFor(b).name}</Link>
                      <p className="text-xs text-muted">{getProperty(b.propertyId).nickname} · {b.nights} netter · ankomst {d(b.checkIn)}</p>
                    </div>
                    <Badge tone={SIGN[st].tone}>{SIGN[st].label}</Badge>
                    {st !== "signed" && (
                      <Button size="sm" onClick={() => setSign({ ...sign, [b.id]: "sent" })}>
                        <Send className="h-3.5 w-3.5" />{st === "sent" ? "Send påminnelse" : "Send avtale"}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
          <div className="space-y-6">
            <Card className="p-5">
              <p className="text-sm font-semibold">Når skal avtalen sendes?</p>
              <div className="mt-3 space-y-3 text-sm">
                <label className="flex items-center justify-between gap-3">Opphold på 7 netter eller mer <Toggle on={contractOn.longStays} label="Lange opphold" onChange={(v) => setContractOn({ ...contractOn, longStays: v })} /></label>
                <label className="flex items-center justify-between gap-3">Alle bookinger <Toggle on={contractOn.all} label="Alle bookinger" onChange={(v) => setContractOn({ ...contractOn, all: v })} /></label>
              </div>
              <p className="mt-3 text-xs text-muted">Sendes 7 dager før ankomst. Dørkoden sendes ikke før avtalen er signert.</p>
            </Card>
            <Card>
              <CardHeader title="Maler" />
              <ul className="space-y-1 px-3 pb-3 text-sm">
                {["Standard leieavtale og husregler", "Lengre opphold (over 30 dager)", "Bedriftsleie"].map((t) => (
                  <li key={t} className="flex items-center gap-3 rounded-xl p-2 hover:bg-sand-50">
                    <FileText className="h-4 w-4 text-fjord-500" />
                    <span className="flex-1">{t}</span>
                    <Button size="sm" variant="ghost">Rediger</Button>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
