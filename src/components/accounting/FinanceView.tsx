"use client";

import clsx from "clsx";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { AlertTriangle, Download, FileSpreadsheet, Info, Landmark, Paperclip, Plus, Printer, Receipt, Trash2, X } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge, Button, Card, CardHeader, Empty, PageHeader, Photo, Stat, Tabs, Toggle } from "@/components/app/ui";
import { addExpenseAction, deleteExpenseAction } from "@/lib/accounting/actions";
import { CATEGORY_LABEL } from "@/lib/accounting/accounts";
import { EXPORT_FORMATS, type ExportFormat } from "@/lib/accounting/export";
import { nok, nok2 } from "@/lib/accounting/format";
import { LEVY_SOURCES } from "@/lib/accounting/levy-registry";
import { formatIsoDate, shortDate } from "@/lib/accounting/period";
import type { AccountMap, AcctExpense, ExpenseCategory, JournalEntry, VatReport } from "@/lib/accounting/types";
import type { LevyMonthReport } from "@/lib/accounting/visitor-levy";
import type { Currency } from "@/lib/billing/money";
import type { Country } from "@/lib/billing/tax";
import { useCurrency } from "@/components/app/AppI18n";
import { LevyNotes, LevyReportTables } from "./LevyReport";

type Tab = "oversikt" | "utgifter" | "mva" | "besoksbidrag" | "eksport";

interface PL {
  bookings: number;
  nights: number;
  grossBookingValue: number;
  channelFees: number;
  ownRevenue: number;
  managementFees: number;
  ownerPayouts: number;
  costs: number;
  revenue: number;
  result: number;
}

const delta = (a: number, b: number) => (b ? ((a - b) / Math.abs(b)) * 100 : undefined);

export function FinanceView(props: {
  mode: "demo" | "live";
  initialTab: Tab;
  month: { key: string; label: string; from: string; to: string };
  monthOptions: { key: string; label: string }[];
  termKey: string;
  termOptions: { key: string; label: string }[];
  pl: PL;
  prevPl: PL;
  chart: { key: string; label: string; revenue: number; costs: number; gbv: number }[];
  perProperty: { id: string; name: string; image?: string; owner: string | null; gbv: number; nights: number }[];
  expenses: AcctExpense[];
  properties: { id: string; name: string; ownerId: string | null }[];
  owners: { id: string; name: string }[];
  vat: VatReport;
  vatRegistered: boolean;
  levy: LevyMonthReport;
  /** Frist for rapportering og innbetaling av besøksbidrag for måneden. */
  levyDueDate: string;
  currency: Currency;
  country: Country;
  journal: JournalEntry[];
  balance: { account: string; name: string; balance: number }[];
  accountNames: Record<string, string>;
  accounts: AccountMap;
}) {
  // Beløp i organisasjonens valuta, også før layouten sender valutaen selv.
  useCurrency(props.currency);
  const router = useRouter();
  const [tab, setTabState] = useState<Tab>(props.initialTab);
  const go = (patch: Record<string, string>) => {
    const sp = new URLSearchParams({ maaned: props.month.key, termin: props.termKey, fane: tab, ...patch });
    router.push(`/app/okonomi?${sp.toString()}`, { scroll: false });
  };
  const setTab = (t: Tab) => {
    setTabState(t);
    window.history.replaceState(null, "", `/app/okonomi?${new URLSearchParams({ maaned: props.month.key, termin: props.termKey, fane: t }).toString()}`);
  };
  const { pl, prevPl } = props;

  return (
    <div>
      <PageHeader
        title="Økonomi"
        subtitle={`${props.month.label} · regnskap, mva, besøksbidrag og regnskapseksport${props.mode === "demo" ? " · demodata" : ""}`}
        actions={
          <>
            <select
              value={props.month.key}
              onChange={(e) => go({ maaned: e.target.value })}
              className="h-9 cursor-pointer rounded-xl border border-sand-200 bg-white px-3 text-sm"
              aria-label="Velg måned"
            >
              {props.monthOptions.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                { id: "oversikt", label: "Oversikt" },
                { id: "utgifter", label: "Utgifter" },
                { id: "mva", label: "Mva" },
                { id: "besoksbidrag", label: "Besøksbidrag" },
                { id: "eksport", label: "Regnskapseksport" },
              ]}
            />
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Bookingverdi" value={nok(pl.grossBookingValue)} delta={delta(pl.grossBookingValue, prevPl.grossBookingValue)} hint={`${pl.bookings} utsjekk · ${pl.nights} netter`} />
        <Stat label="Egne inntekter" value={nok(pl.revenue)} delta={delta(pl.revenue, prevPl.revenue)} hint="egen utleie + honorar" />
        <Stat label="Kostnader" value={nok(pl.costs)} hint="ekskl. utlegg for eiere" />
        <Stat label="Resultat" value={nok(pl.result)} delta={delta(pl.result, prevPl.result)} hint="mot forrige måned" />
      </div>

      {tab === "oversikt" && <Overview {...props} />}
      {tab === "utgifter" && <Expenses expenses={props.expenses} properties={props.properties} mode={props.mode} />}
      {tab === "mva" && props.country !== "NO" && <ForeignVatNotice country={props.country} />}
      {tab === "mva" && props.country === "NO" && <Vat vat={props.vat} vatRegistered={props.vatRegistered} termKey={props.termKey} termOptions={props.termOptions} onTerm={(t) => go({ termin: t, fane: "mva" })} />}
      {tab === "besoksbidrag" && <Levy report={props.levy} month={props.month} currency={props.currency} vatRegistered={props.vatRegistered} dueDate={props.levyDueDate} />}
      {tab === "eksport" && <Export month={props.month} journal={props.journal} balance={props.balance} country={props.country} />}
    </div>
  );
}

// ---------------------------------------------------------------------------

function Overview({ chart, perProperty, pl, month }: { chart: { label: string; revenue: number; costs: number }[]; perProperty: { id: string; name: string; image?: string; owner: string | null; gbv: number; nights: number }[]; pl: PL; month: { label: string } }) {
  const data = chart.map((c) => ({ name: c.label, Inntekt: Math.round(c.revenue / 100), Kostnader: Math.round(c.costs / 100) }));
  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <Card className="xl:col-span-2">
        <CardHeader title="Inntekter og kostnader siste 6 måneder" subtitle="Egen utleie og forvaltningshonorar, bokført ved utsjekk" />
        <div className="h-72 px-2 pb-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ left: 8, right: 16 }}>
              <CartesianGrid vertical={false} stroke="#ede7db" />
              <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5b6b69" }} />
              <YAxis tickLine={false} axisLine={false} width={48} tick={{ fontSize: 11, fill: "#5b6b69" }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
              <Tooltip formatter={(v) => nok(Number(v) * 100)} contentStyle={{ borderRadius: 12, border: "1px solid #ede7db", fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Inntekt" fill="#4a82cd" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Kostnader" fill="#f5a23a" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card>
        <CardHeader title={`Resultat ${month.label.toLowerCase()}`} />
        <dl className="space-y-2 px-5 pb-5 text-sm">
          <Line label="Bookingverdi totalt" value={nok(pl.grossBookingValue)} muted />
          <Line label="Kanalprovisjon" value={`−${nok(pl.channelFees)}`} muted />
          <Line label="Til eiere" value={nok(pl.ownerPayouts)} muted />
          <div className="my-2 border-t border-sand-200" />
          <Line label="Egen utleie (inkl. mva)" value={nok(pl.ownRevenue)} />
          <Line label="Honorar og vaskegebyr" value={nok(pl.managementFees)} />
          <Line label="Kostnader" value={`−${nok(pl.costs)}`} />
          <div className="flex justify-between border-t border-sand-200 pt-2 font-semibold">
            <dt>Resultat</dt>
            <dd className="tabular-nums">{nok(pl.result)}</dd>
          </div>
        </dl>
        <div className="border-t border-sand-100 px-5 py-3">
          <Link href="/app/eiere" className="text-xs font-medium text-fjord-600 hover:underline">
            Gå til eieroppgjør →
          </Link>
        </div>
      </Card>
      <Card className="xl:col-span-3">
        <CardHeader title="Per eiendom" subtitle="Bookingverdi for opphold med utsjekk i måneden" />
        <div className="grid gap-1 px-3 pb-3 sm:grid-cols-2 xl:grid-cols-4">
          {perProperty.map((p) => (
            <div key={p.id} className="flex items-center gap-3 rounded-xl p-2 text-sm">
              {p.image ? <Photo src={p.image} alt="" className="h-9 w-9 rounded-lg" /> : <span className="h-9 w-9 rounded-lg bg-sand-100" />}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{p.name}</p>
                <p className="truncate text-xs text-muted">{p.owner ?? "Egen"} · {p.nights} netter</p>
              </div>
              <span className="font-medium tabular-nums">{nok(p.gbv)}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function Line({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={clsx("flex justify-between", muted && "text-muted")}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

// ---------------------------------------------------------------------------

const VAT_CHOICES = [
  { id: "25", label: "25 %", rate: 0.25 },
  { id: "15", label: "15 %", rate: 0.15 },
  { id: "12", label: "12 %", rate: 0.12 },
  { id: "0", label: "Ingen", rate: 0 },
];

function Expenses({ expenses, properties, mode }: { expenses: AcctExpense[]; properties: { id: string; name: string; ownerId: string | null }[]; mode: "demo" | "live" }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState<string>("alle");
  const [pending, start] = useTransition();
  const propName = (id: string | null) => (id ? properties.find((p) => p.id === id)?.name ?? "–" : "Felles");
  const list = expenses.filter((e) => filter === "alle" || (filter === "eier" ? e.billableToOwner : filter === "kvittering" ? !e.hasReceipt : e.propertyId === filter));
  const total = list.reduce((s, e) => s + e.amount, 0);
  const vat = list.reduce((s, e) => s + e.vatAmount, 0);
  return (
    <div className="space-y-4">
      {adding && <ExpenseForm properties={properties} onClose={() => setAdding(false)} />}
      <Card>
        <CardHeader
          title="Utgifter"
          subtitle={`${list.length} utgifter · ${nok(total)} · herav mva ${nok(vat)}`}
          action={
            <div className="flex items-center gap-2">
              <select value={filter} onChange={(e) => setFilter(e.target.value)} className="h-8 cursor-pointer rounded-xl border border-sand-200 bg-white px-2 text-xs" aria-label="Filter">
                <option value="alle">Alle</option>
                <option value="eier">Viderefaktureres eier</option>
                <option value="kvittering">Mangler kvittering</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <Button size="sm" variant="primary" onClick={() => setAdding(true)}>
                <Plus className="h-3.5 w-3.5" />
                Ny utgift
              </Button>
            </div>
          }
        />
        {list.length === 0 ? (
          <Empty icon={<Receipt className="h-5 w-5" />} title="Ingen utgifter" text="Legg inn strøm, vedlikehold, renhold og andre kostnader. Utlegg på eiers eiendom havner automatisk i eieroppgjøret." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-y border-sand-200 text-left text-xs text-muted">
                  <th className="px-5 py-2 font-medium">Dato</th>
                  <th className="px-5 py-2 font-medium">Eiendom</th>
                  <th className="px-5 py-2 font-medium">Kategori</th>
                  <th className="px-5 py-2 font-medium">Beskrivelse</th>
                  <th className="px-5 py-2 font-medium">Føres mot</th>
                  <th className="px-5 py-2 text-right font-medium">Mva</th>
                  <th className="px-5 py-2 text-right font-medium">Beløp</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {list.map((e) => (
                  <tr key={e.id} className="group border-b border-sand-100">
                    <td className="px-5 py-3 text-muted">{shortDate(e.date)}</td>
                    <td className="px-5 py-3">{propName(e.propertyId)}</td>
                    <td className="px-5 py-3">
                      <Badge>{CATEGORY_LABEL[e.category]}</Badge>
                    </td>
                    <td className="px-5 py-3">
                      {e.description}
                      {e.vendor && <span className="text-muted"> · {e.vendor}</span>}
                      {e.hasReceipt ? <Paperclip className="ml-1 inline h-3.5 w-3.5 text-muted" aria-label="Kvittering" /> : <Badge tone="amber" className="ml-2">Mangler kvittering</Badge>}
                    </td>
                    <td className="px-5 py-3">{e.billableToOwner ? <Badge tone="fjord">Eier</Badge> : <span className="text-xs text-muted">Egen kostnad</span>}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-muted">{e.vatAmount ? nok(e.vatAmount) : "–"}</td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums">{nok(e.amount)}</td>
                    <td className="pr-3 text-right">
                      <button
                        aria-label="Slett"
                        disabled={pending}
                        onClick={() =>
                          start(async () => {
                            await deleteExpenseAction(e.id);
                            router.refresh();
                          })
                        }
                        className="cursor-pointer rounded-lg p-1.5 text-muted opacity-0 hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {mode === "demo" && <p className="px-5 py-3 text-xs text-muted">Demo: endringer lagres til serveren starter på nytt.</p>}
      </Card>
    </div>
  );
}

function ExpenseForm({ properties, onClose }: { properties: { id: string; name: string; ownerId: string | null }[]; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ date: today, propertyId: properties[0]?.id ?? "", category: "maintenance" as ExpenseCategory, description: "", vendor: "", amount: "", vat: "25", billable: Boolean(properties[0]?.ownerId), receipt: false });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const owned = properties.find((p) => p.id === f.propertyId)?.ownerId;
  const amountMinor = Math.round(Number(f.amount.replace(/\s/g, "").replace(",", ".")) * 100);
  const rate = VAT_CHOICES.find((v) => v.id === f.vat)!.rate;
  const vatMinor = Number.isFinite(amountMinor) ? Math.round(amountMinor - amountMinor / (1 + rate)) : 0;
  const submit = () =>
    start(async () => {
      try {
        setError(null);
        await addExpenseAction({
          date: f.date,
          propertyId: f.propertyId || null,
          category: f.category,
          description: f.description,
          vendor: f.vendor || undefined,
          amount: amountMinor,
          vatAmount: vatMinor,
          billableToOwner: Boolean(owned) && f.billable,
          hasReceipt: f.receipt,
        });
        onClose();
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Kunne ikke lagre");
      }
    });
  const input = "h-9 w-full rounded-xl border border-sand-200 bg-white px-3 text-sm outline-none focus:border-fjord-400";
  return (
    <Card>
      <CardHeader title="Ny utgift" action={<button onClick={onClose} aria-label="Lukk" className="cursor-pointer text-muted hover:text-ink"><X className="h-4 w-4" /></button>} />
      <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2 xl:grid-cols-4">
        <label className="text-xs text-muted">
          Dato
          <input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} className={clsx(input, "mt-1 text-ink")} />
        </label>
        <label className="text-xs text-muted">
          Eiendom
          <select value={f.propertyId} onChange={(e) => { set("propertyId", e.target.value); set("billable", Boolean(properties.find((p) => p.id === e.target.value)?.ownerId) && f.category !== "cleaning"); }} className={clsx(input, "mt-1 text-ink")}>
            <option value="">Felles (ingen eiendom)</option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-muted">
          Kategori
          <select value={f.category} onChange={(e) => set("category", e.target.value as ExpenseCategory)} className={clsx(input, "mt-1 text-ink")}>
            {Object.entries(CATEGORY_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-muted">
          Leverandør
          <input value={f.vendor} onChange={(e) => set("vendor", e.target.value)} className={clsx(input, "mt-1 text-ink")} placeholder="F.eks. Tibber" />
        </label>
        <label className="text-xs text-muted sm:col-span-2">
          Beskrivelse
          <input value={f.description} onChange={(e) => set("description", e.target.value)} className={clsx(input, "mt-1 text-ink")} placeholder="Hva gjelder utgiften?" />
        </label>
        <label className="text-xs text-muted">
          Beløp inkl. mva (kr)
          <input inputMode="decimal" value={f.amount} onChange={(e) => set("amount", e.target.value)} className={clsx(input, "mt-1 text-ink")} placeholder="0" />
        </label>
        <div className="text-xs text-muted">
          Mva-sats
          <div className="mt-1 flex gap-1">
            {VAT_CHOICES.map((v) => (
              <button key={v.id} onClick={() => set("vat", v.id)} className={clsx("h-9 flex-1 cursor-pointer rounded-xl border text-xs", f.vat === v.id ? "border-fjord-500 bg-fjord-50 text-fjord-800" : "border-sand-200 text-ink")}>
                {v.label}
              </button>
            ))}
          </div>
          {vatMinor > 0 && <span className="mt-1 block">Herav mva {nok2(vatMinor)}</span>}
        </div>
        <label className={clsx("flex items-center justify-between rounded-xl bg-sand-50 px-3 py-2 text-sm sm:col-span-2", !owned && "opacity-50")}>
          <span>
            Viderefakturer til eier
            <span className="block text-xs text-muted">{owned ? "Trekkes fra i eierens oppgjør" : "Eiendommen har ingen eier"}</span>
          </span>
          <Toggle on={Boolean(owned) && f.billable} onChange={(v) => owned && set("billable", v)} />
        </label>
        <label className="flex items-center justify-between rounded-xl bg-sand-50 px-3 py-2 text-sm">
          Kvittering mottatt
          <Toggle on={f.receipt} onChange={(v) => set("receipt", v)} />
        </label>
        <div className="flex items-center justify-end gap-2">
          {error && <span className="text-xs text-rose-600">{error}</span>}
          <Button onClick={onClose}>Avbryt</Button>
          <Button variant="primary" disabled={pending || !f.description.trim() || !(amountMinor > 0)} onClick={submit}>
            {pending ? "Lagrer …" : "Lagre"}
          </Button>
        </div>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------

function Vat({ vat, vatRegistered, termKey, termOptions, onTerm }: { vat: VatReport; vatRegistered: boolean; termKey: string; termOptions: { key: string; label: string }[]; onTerm: (t: string) => void }) {
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <Card>
        <CardHeader
          title="Mva-melding"
          subtitle={`${vat.period.label} · frist ${formatIsoDate(vat.dueDate)}`}
          icon={<Landmark className="h-4 w-4 text-fjord-500" />}
          action={
            <select value={termKey} onChange={(e) => onTerm(e.target.value)} className="h-8 cursor-pointer rounded-xl border border-sand-200 bg-white px-2 text-xs" aria-label="Termin">
              {termOptions.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          }
        />
        {!vatRegistered ? (
          <div className="px-5 pb-5 text-sm text-muted">{vat.notes[0]}</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-sand-200 text-left text-xs text-muted">
                <th className="px-5 py-2 font-medium">Kode</th>
                <th className="px-5 py-2 font-medium">Beskrivelse</th>
                <th className="px-5 py-2 text-right font-medium">Grunnlag</th>
                <th className="px-5 py-2 text-right font-medium">Mva</th>
              </tr>
            </thead>
            <tbody>
              {vat.rows.map((r) => (
                <tr key={r.code} className="border-b border-sand-100">
                  <td className="px-5 py-3 font-mono text-xs">{r.code}</td>
                  <td className="px-5 py-3">{r.label}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{nok2(r.base)}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{r.direction === "input" ? "−" : ""}{nok2(r.vat)}</td>
                </tr>
              ))}
              {vat.rows.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-5 py-6 text-center text-muted">Ingen mva-pliktige transaksjoner i terminen.</td>
                </tr>
              )}
              <tr className="font-semibold">
                <td className="px-5 py-3" colSpan={3}>
                  {vat.payable >= 0 ? "Å betale" : "Til gode"}
                </td>
                <td className="px-5 py-3 text-right tabular-nums">{nok2(Math.abs(vat.payable))}</td>
              </tr>
            </tbody>
          </table>
        )}
      </Card>
      <div className="space-y-4">
        <Card className="p-5">
          <p className="text-xs text-muted">Utgående mva</p>
          <p className="text-xl font-semibold tabular-nums">{nok(vat.outputVat)}</p>
          <p className="mt-3 text-xs text-muted">Inngående mva (fradrag)</p>
          <p className="text-xl font-semibold tabular-nums">{nok(vat.inputVat)}</p>
        </Card>
        <Card className="space-y-2 p-5 text-xs text-muted">
          <p className="flex items-center gap-1.5 font-medium text-ink">
            <Info className="h-3.5 w-3.5" />
            Slik er tallene regnet
          </p>
          <p>Overnatting på egne eiendommer: 12 %. Forvaltningshonorar, vaskegebyr forvalter beholder og påslag på utlegg: 25 %. Inngående mva fra egne kostnader; utlegg som viderefaktureres eier er holdt utenfor.</p>
          {vat.notes.map((n) => (
            <p key={n}>{n}</p>
          ))}
          <p>Fjordly sender ikke mva-meldingen. Bruk tallene som kontroll mot regnskapssystemet ditt.</p>
        </Card>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

const VAT_AUTHORITY: Record<Country, { name: string; url: string }> = {
  NO: { name: "Skatteetaten", url: "https://www.skatteetaten.no/" },
  SE: { name: "Skatteverket", url: "https://www.skatteverket.se/" },
  DK: { name: "Skattestyrelsen", url: "https://skat.dk/" },
  FI: { name: "Verohallinto", url: "https://vero.fi/en/businesses-and-corporations/taxes-and-charges/vat/rates-of-vat/" },
};

/** Mva-meldingen her følger norske koder og terminer. Andre land får ikke en melding som ser riktig ut uten å være det. */
function ForeignVatNotice({ country }: { country: Country }) {
  const a = VAT_AUTHORITY[country];
  return (
    <Card className="flex items-start gap-3 p-5 text-sm">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-fjord-500" />
      <div className="space-y-1 text-muted">
        <p className="font-medium text-ink">Mva-oppstillingen finnes bare for norske organisasjoner</p>
        <p>Oppstillingen bruker norske mva-koder og terminer. Priser og kvitteringer til gjest regnes med satsen i landet eiendommen ligger i, men selve momsrapporten må du ta i regnskapssystemet ditt.</p>
        <p>
          <a href={a.url} target="_blank" rel="noreferrer" className="text-fjord-600 hover:underline">Momsregler hos {a.name}</a>
        </p>
      </div>
    </Card>
  );
}

function Levy({ report, month, currency, vatRegistered, dueDate }: { report: LevyMonthReport; month: { key: string; label: string }; currency: Currency; vatRegistered: boolean; dueDate: string }) {
  const t = report.totals;
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <Card className="pb-4">
        <CardHeader
          title={`Besøksbidrag per kommune, ${month.label.toLowerCase()}`}
          subtitle="Netter som faller i måneden, alle kanaler"
          action={
            report.rows.length > 0 ? (
              <div className="flex gap-2">
                <a href={`/utskrift/besoksbidrag/${month.key}`} target="_blank" rel="noreferrer">
                  <Button size="sm">
                    <Printer className="h-3.5 w-3.5" />
                    Skriv ut
                  </Button>
                </a>
                <a href={`/api/okonomi/besoksbidrag?maaned=${month.key}`} download>
                  <Button size="sm" variant="primary">
                    <Download className="h-3.5 w-3.5" />
                    CSV
                  </Button>
                </a>
              </div>
            ) : undefined
          }
        />
        {report.rows.length === 0 ? (
          <Empty icon={<Landmark className="h-5 w-5" />} title="Ingen avgift å rapportere denne måneden" text="Ingen opphold i måneden ligger i en kommune der avgiften har trådt i kraft." />
        ) : (
          <LevyReportTables report={report} currency={currency} />
        )}
        <div className="px-5 pt-4">
          <LevyNotes report={report} />
        </div>
      </Card>
      <div className="space-y-4">
        {report.rows.length > 0 && (
          <Card className="p-5">
            <p className="text-xs text-muted">Du betaler inn for {month.label.toLowerCase()}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{nok2(t.hostPays)}</p>
            <p className="mt-1 text-xs text-muted">Kanalene er ansvarlige for {nok2(t.channelResponsible)} av {nok2(t.amount)}.</p>
            <p className="mt-3 text-xs text-muted">
              {vatRegistered ? `Følger mva-terminen: frist ${formatIsoDate(dueDate)}.` : `Ikke mva-registrert: betales årlig, frist ${formatIsoDate(dueDate)}.`} Eiere som selv er selger kan ha en annen frist.
            </p>
          </Card>
        )}
        <Card className="h-fit space-y-2 p-5 text-xs text-muted">
          <p className="flex items-center gap-1.5 font-medium text-ink">
            <AlertTriangle className="h-3.5 w-3.5 text-sol-500" />
            Slik regner vi
          </p>
          <p>Besøksbidraget er 3 % av prisen for overnattingen uten mva, for opphold under 30 døgn. Mva kommer i tillegg. Kanalprovisjon trekkes ikke fra grunnlaget.</p>
          <p>Den som selger overnattingen betaler inn til kommunen. Er selgeren ikke mva-registrert og kanalen krever inn betalingen fra gjesten, er kanalen ansvarlig. Hvilke kanaler det gjelder velger du under <Link href="/app/regler" className="text-fjord-600 hover:underline">Regler</Link>.</p>
          <p>Vi vet ikke om kanalen faktisk har betalt inn. Kontroller mot utbetalingsrapporten fra kanalen.</p>
          <p>Startdato per kommune følger lokal forskrift. Der datoen ikke er bekreftet, står det i rapporten.</p>
          <ul className="space-y-0.5 pt-1">
            {LEVY_SOURCES.map((x) => (
              <li key={x.url}>
                <a href={x.url} target="_blank" rel="noreferrer" className="text-fjord-600 hover:underline">{x.label}</a>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function Export({ month, journal, balance, country }: { month: { key: string; label: string; from: string; to: string }; journal: JournalEntry[]; balance: { account: string; name: string; balance: number }[]; country: Country }) {
  // Fiken og Tripletex er norske regnskapssystemer: andre land får bare den generelle hovedboken.
  const formats = country === "NO" ? EXPORT_FORMATS : EXPORT_FORMATS.filter((f) => f.id === "hovedbok");
  const [format, setFormat] = useState<ExportFormat>(country === "NO" ? "tripletex" : "hovedbok");
  const [startVoucher, setStartVoucher] = useState(1);
  const href = `/api/okonomi/eksport?${new URLSearchParams({ format, fra: month.from, til: month.to, bilag: String(startVoucher) }).toString()}`;
  const counts = useMemo(() => {
    const c = { booking: 0, expense: 0, owner_settlement: 0, owner_payout: 0 };
    for (const e of journal) c[e.kind]++;
    return c;
  }, [journal]);
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <div className="space-y-4">
        <Card>
          <CardHeader title={`Eksport for ${month.label.toLowerCase()}`} subtitle={`${journal.length} bilag: ${counts.booking} bookinger, ${counts.expense} utgifter, ${counts.owner_settlement} månedshonorar, ${counts.owner_payout} utbetalinger til eiere`} icon={<FileSpreadsheet className="h-4 w-4 text-fjord-500" />} />
          <div className="grid gap-3 px-5 sm:grid-cols-3">
            {formats.map((f) => (
              <button key={f.id} onClick={() => setFormat(f.id)} className={clsx("cursor-pointer rounded-xl border p-3 text-left transition", format === f.id ? "border-fjord-500 bg-fjord-50" : "border-sand-200 hover:border-sand-300")}>
                <p className="text-sm font-semibold">{f.name}</p>
                <p className="mt-1 text-xs text-muted">{f.description}</p>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 p-5">
            <label className="text-xs text-muted">
              Første bilagsnummer
              <input type="number" min={1} value={startVoucher} onChange={(e) => setStartVoucher(Math.max(1, Number(e.target.value) || 1))} className="mt-1 block h-9 w-32 rounded-xl border border-sand-200 px-3 text-sm text-ink" />
            </label>
            <a href={href} download>
              <Button variant="primary">
                <Download className="h-4 w-4" />
                Last ned CSV
              </Button>
            </a>
          </div>
        </Card>
        <Card>
          <CardHeader title="Bilag" subtitle="Forhåndsvisning. Beløp med mva-kode er inkl. mva." />
          <div className="max-h-[520px] overflow-auto">
            <table className="w-full min-w-[640px] text-xs">
              <thead className="sticky top-0 bg-white">
                <tr className="border-y border-sand-200 text-left text-muted">
                  <th className="px-5 py-2 font-medium">Bilag</th>
                  <th className="px-5 py-2 font-medium">Dato</th>
                  <th className="px-5 py-2 font-medium">Konto</th>
                  <th className="px-5 py-2 font-medium">Tekst</th>
                  <th className="px-5 py-2 font-medium">Mva</th>
                  <th className="px-5 py-2 text-right font-medium">Debet</th>
                  <th className="px-5 py-2 text-right font-medium">Kredit</th>
                </tr>
              </thead>
              <tbody>
                {journal.slice(0, 60).map((e) =>
                  e.lines.map((l, i) => (
                    <tr key={`${e.voucher}-${i}`} className={clsx(i === e.lines.length - 1 && "border-b border-sand-200")}>
                      <td className="px-5 py-1.5 text-muted">{i === 0 ? e.voucher : ""}</td>
                      <td className="px-5 py-1.5 text-muted">{i === 0 ? formatIsoDate(e.date) : ""}</td>
                      <td className="px-5 py-1.5 font-mono">{l.account}</td>
                      <td className="px-5 py-1.5">{i === 0 ? e.description : l.description ?? ""}</td>
                      <td className="px-5 py-1.5 font-mono">{l.vatCode ?? ""}</td>
                      <td className="px-5 py-1.5 text-right tabular-nums">{l.amount > 0 ? nok2(l.amount) : ""}</td>
                      <td className="px-5 py-1.5 text-right tabular-nums">{l.amount < 0 ? nok2(-l.amount) : ""}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
            {journal.length > 60 && <p className="px-5 py-3 text-xs text-muted">Viser 60 av {journal.length} bilag. Alle er med i filen.</p>}
          </div>
        </Card>
      </div>
      <Card className="h-fit">
        <CardHeader title="Saldobalanse for perioden" subtitle="Mva splittet ut på 2700/2710" />
        <table className="w-full text-xs">
          <tbody>
            {balance.map((b) => (
              <tr key={b.account} className="border-b border-sand-100">
                <td className="px-5 py-2 font-mono">{b.account}</td>
                <td className="py-2">{b.name}</td>
                <td className="px-5 py-2 text-right tabular-nums">{nok2(b.balance)}</td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td className="px-5 py-2" colSpan={2}>
                Sum
              </td>
              <td className="px-5 py-2 text-right tabular-nums">{nok2(balance.reduce((s, b) => s + b.balance, 0))}</td>
            </tr>
          </tbody>
        </table>
        <p className="px-5 py-3 text-xs text-muted">Kontoplan etter NS 4102 og SAF-T mva-koder (3, 33, 1). Kontoene kan tilpasses per organisasjon. Avstem kundefordringer mot utbetalinger fra kanalene og utbetalinger til eiere mot bank.</p>
      </Card>
    </div>
  );
}
