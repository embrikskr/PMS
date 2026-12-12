"use client";

import clsx from "clsx";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Building2, Check, ChevronRight, ExternalLink, Home, KeyRound, Mail, Plus, Printer, Send, User, Wallet, X } from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader, Photo, Stat, Tabs, Toggle } from "@/components/app/ui";
import { StatementDocument } from "@/components/accounting/StatementDocument";
import { useCurrency } from "@/components/app/AppI18n";
import { saveAgreementAction, saveOwnerAction, setPortalAccessAction, setStatementStatusAction } from "@/lib/accounting/actions";
import { nok, nok2, pctLabel } from "@/lib/accounting/format";
import { COMMISSION_BASE_LABEL, RECOGNITION_LABEL, STATUS_LABEL, STATUS_TONE } from "@/lib/accounting/labels";
import { formatIsoDate } from "@/lib/accounting/period";
import type { AcctProperty, Owner, OwnerAgreement, OwnerStatement } from "@/lib/accounting/types";

// ---------------------------------------------------------------------------
// Liste
// ---------------------------------------------------------------------------

export interface OwnerRow {
  owner: Owner;
  properties: AcctProperty[];
  current: OwnerStatement;
  previous: OwnerStatement;
  ytdPayout: number;
}

export function OwnersList({ rows, unassigned, monthLabel, prevLabel, mode, currency }: { rows: OwnerRow[]; unassigned: AcctProperty[]; monthLabel: string; prevLabel: string; mode: "demo" | "live"; currency?: string }) {
  useCurrency(currency);
  const [creating, setCreating] = useState(false);
  const totalPrev = rows.reduce((s, r) => s + Math.max(0, r.previous.totals.payout), 0);
  const fees = rows.reduce((s, r) => s + r.current.totals.commission + r.current.totals.monthlyFee, 0);
  const drafts = rows.filter((r) => r.previous.status === "draft" || r.previous.status === "approved").length;
  return (
    <div>
      <PageHeader
        title="Eiere"
        subtitle={`${rows.length} eiere · ${rows.reduce((s, r) => s + r.properties.length, 0)} eiendommer under forvaltning${mode === "demo" ? " · demodata" : ""}`}
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" />
            Ny eier
          </Button>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label={`Til utbetaling for ${prevLabel.toLowerCase()}`} value={nok(totalPrev)} hint={`${drafts} oppgjør ikke sendt`} />
        <Stat label={`Honorar ${monthLabel.toLowerCase()}`} value={nok(fees)} hint="ekskl. mva, så langt" />
        <Stat label="Eiere med portaltilgang" value={`${rows.filter((r) => r.owner.portalAccess).length} av ${rows.length}`} />
        <Stat label="Eiendommer uten eier" value={unassigned.length} hint="regnes som egne" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {rows.map(({ owner, properties, current, previous, ytdPayout }) => (
          <Link key={owner.id} href={`/app/eiere/${owner.id}`} className="group">
            <Card className="h-full p-5 transition group-hover:border-fjord-300">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-fjord-50 text-fjord-700">
                    {owner.kind === "company" ? <Building2 className="h-5 w-5" /> : <User className="h-5 w-5" />}
                  </span>
                  <div>
                    <p className="font-semibold">{owner.name}</p>
                    <p className="text-xs text-muted">
                      {pctLabel(owner.agreement.commissionPercent)} av {COMMISSION_BASE_LABEL[owner.agreement.commissionBase].toLowerCase()}
                      {owner.agreement.monthlyFee ? ` + ${nok(owner.agreement.monthlyFee)}/mnd` : ""}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted transition group-hover:translate-x-0.5" />
              </div>
              <div className="mt-4 flex -space-x-2">
                {properties.map((p) => (p.image ? <Photo key={p.id} src={p.image} alt={p.nickname} className="h-8 w-8 rounded-lg ring-2 ring-white" /> : null))}
                <span className="pl-4 text-xs text-muted self-center">{properties.map((p) => p.nickname).join(", ") || "Ingen eiendommer"}</span>
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <dt className="text-muted">{prevLabel}</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{nok(previous.totals.payout)}</dd>
                  <dd className="mt-1">
                    <Badge tone={STATUS_TONE[previous.status]}>{STATUS_LABEL[previous.status]}</Badge>
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">{monthLabel} hittil</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{nok(current.totals.payout)}</dd>
                  <dd className="mt-1 text-muted">{current.totals.bookings} bookinger</dd>
                </div>
                <div>
                  <dt className="text-muted">I år</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{nok(ytdPayout)}</dd>
                  <dd className="mt-1 text-muted">{owner.portalAccess ? "Har portal" : "Uten portal"}</dd>
                </div>
              </dl>
            </Card>
          </Link>
        ))}
      </div>
      {creating && <OwnerDialog properties={[...unassigned]} onClose={() => setCreating(false)} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Ny / rediger eier
// ---------------------------------------------------------------------------

export function OwnerDialog({ owner, properties, selected = [], onClose }: { owner?: Owner; properties: AcctProperty[]; selected?: string[]; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: owner?.name ?? "",
    kind: owner?.kind ?? ("person" as Owner["kind"]),
    email: owner?.email ?? "",
    phone: owner?.phone ?? "",
    orgNumber: owner?.orgNumber ?? "",
    bankAccount: owner?.bankAccount ?? "",
    address: owner?.address ?? "",
    vatRegistered: owner?.vatRegistered ?? false,
    propertyIds: selected,
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const submit = () =>
    start(async () => {
      try {
        setError(null);
        const res = await saveOwnerAction({
          id: owner?.id,
          name: form.name,
          kind: form.kind,
          email: form.email || null,
          phone: form.phone || null,
          orgNumber: form.orgNumber || null,
          bankAccount: form.bankAccount || null,
          address: form.address || null,
          vatRegistered: form.vatRegistered,
          propertyIds: form.propertyIds,
        });
        onClose();
        router.push(`/app/eiere/${res.id}`);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Noe gikk galt");
      }
    });
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4" role="dialog" aria-modal>
      <Card className="max-h-[90vh] w-full max-w-lg overflow-y-auto">
        <CardHeader title={owner ? "Rediger eier" : "Ny eier"} action={<button onClick={onClose} aria-label="Lukk" className="cursor-pointer text-muted hover:text-ink"><X className="h-4 w-4" /></button>} />
        <div className="space-y-3 px-5 pb-5">
          <div className="flex gap-2">
            {(["person", "company"] as const).map((k) => (
              <button key={k} onClick={() => set("kind", k)} className={clsx("flex-1 cursor-pointer rounded-xl border px-3 py-2 text-sm", form.kind === k ? "border-fjord-500 bg-fjord-50 text-fjord-800" : "border-sand-200")}>
                {k === "person" ? "Privatperson" : "Selskap"}
              </button>
            ))}
          </div>
          <Field label="Navn" value={form.name} onChange={(v) => set("name", v)} autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <Field label="E-post" type="email" value={form.email} onChange={(v) => set("email", v)} />
            <Field label="Telefon" value={form.phone} onChange={(v) => set("phone", v)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kontonummer" value={form.bankAccount} onChange={(v) => set("bankAccount", v)} placeholder="1234.56.78901" />
            {form.kind === "company" && <Field label="Org.nr." value={form.orgNumber} onChange={(v) => set("orgNumber", v)} />}
          </div>
          <Field label="Adresse" value={form.address} onChange={(v) => set("address", v)} />
          {form.kind === "company" && (
            <label className="flex items-center justify-between rounded-xl bg-sand-50 px-3 py-2 text-sm">
              Eier er mva-registrert
              <Toggle on={form.vatRegistered} onChange={(v) => set("vatRegistered", v)} />
            </label>
          )}
          {properties.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted">Eiendommer</p>
              <div className="flex flex-wrap gap-2">
                {properties.map((p) => {
                  const on = form.propertyIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      onClick={() => set("propertyIds", on ? form.propertyIds.filter((x) => x !== p.id) : [...form.propertyIds, p.id])}
                      className={clsx("cursor-pointer rounded-full border px-3 py-1 text-xs", on ? "border-fjord-500 bg-fjord-50 text-fjord-800" : "border-sand-200 text-muted")}
                    >
                      {on && <Check className="mr-1 inline h-3 w-3" />}
                      {p.nickname}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button onClick={onClose}>Avbryt</Button>
            <Button variant="primary" onClick={submit} disabled={pending || !form.name.trim()}>
              {pending ? "Lagrer …" : "Lagre"}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

function Field({ label, value, onChange, type = "text", placeholder, autoFocus, suffix }: { label: string; value: string | number; onChange: (v: string) => void; type?: string; placeholder?: string; autoFocus?: boolean; suffix?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      <span className="relative block">
        <input
          type={type}
          value={value}
          placeholder={placeholder}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-full rounded-xl border border-sand-200 bg-white px-3 text-sm outline-none focus:border-fjord-400 focus:ring-2 focus:ring-fjord-100"
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">{suffix}</span>}
      </span>
    </label>
  );
}

function Select<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="h-9 w-full cursor-pointer rounded-xl border border-sand-200 bg-white px-3 text-sm outline-none focus:border-fjord-400">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

// ---------------------------------------------------------------------------
// Eierdetaljer
// ---------------------------------------------------------------------------

type DetailTab = "oppgjor" | "avtale" | "eiendommer" | "portal";

export interface MonthSummary {
  key: string;
  label: string;
  payout: number;
  revenue: number;
  bookings: number;
  status: OwnerStatement["status"];
}

export function OwnerDetail({
  owner,
  properties,
  allProperties,
  statement,
  months,
  monthKey,
  orgName,
  orgNumber,
  mode,
  currency,
  initialTab,
}: {
  owner: Owner;
  properties: AcctProperty[];
  allProperties: AcctProperty[];
  statement: OwnerStatement;
  months: MonthSummary[];
  monthKey: string;
  orgName: string;
  orgNumber: string | null;
  mode: "demo" | "live";
  currency?: string;
  initialTab: DetailTab;
}) {
  useCurrency(currency);
  const router = useRouter();
  const [tab, setTab] = useState<DetailTab>(initialTab);
  const [editing, setEditing] = useState(false);
  const ytd = months.filter((m) => m.key.startsWith(monthKey.slice(0, 4))).reduce((s, m) => s + m.payout, 0);
  return (
    <div>
      <div className="mb-2 text-xs text-muted">
        <Link href="/app/eiere" className="hover:text-ink">
          Eiere
        </Link>{" "}
        / {owner.name}
      </div>
      <PageHeader
        title={owner.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {owner.email && (
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3.5 w-3.5" />
                {owner.email}
              </span>
            )}
            {owner.bankAccount && <span>Konto {owner.bankAccount}</span>}
            {owner.orgNumber && <span>Org.nr. {owner.orgNumber}</span>}
            <span>Eier siden {formatIsoDate(owner.createdAt)}</span>
          </span>
        }
        actions={
          <>
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                { id: "oppgjor", label: "Oppgjør" },
                { id: "avtale", label: "Avtale" },
                { id: "eiendommer", label: "Eiendommer", count: properties.length },
                { id: "portal", label: "Eierportal" },
              ]}
            />
            <Button onClick={() => setEditing(true)}>Rediger</Button>
          </>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label={`Til utbetaling ${statement.period.label.toLowerCase()}`} value={nok(statement.totals.payout)} hint={STATUS_LABEL[statement.status]} />
        <Stat label="Leieinntekter i perioden" value={nok(statement.totals.revenue)} hint={`${statement.totals.bookings} bookinger · ${statement.totals.nights} netter`} />
        <Stat label="Honorar i perioden" value={nok(statement.totals.commission + statement.totals.monthlyFee)} hint="ekskl. mva" />
        <Stat label={`Til eier i ${monthKey.slice(0, 4)}`} value={nok(ytd)} hint="sum av viste perioder" />
      </div>

      {tab === "oppgjor" && <StatementPanel owner={owner} statement={statement} months={months} monthKey={monthKey} orgName={orgName} orgNumber={orgNumber} mode={mode} />}
      {tab === "avtale" && <AgreementForm owner={owner} />}
      {tab === "eiendommer" && (
        <Card>
          <CardHeader title="Eiendommer" subtitle="Bookinger og utlegg på disse havner i eierens oppgjør" />
          <ul className="divide-y divide-sand-100 px-5 pb-3">
            {properties.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-3">
                {p.image ? <Photo src={p.image} alt="" className="h-10 w-10 rounded-lg" /> : <Home className="h-5 w-5 text-muted" />}
                <div className="flex-1">
                  <p className="font-medium">{p.name}</p>
                  <p className="text-xs text-muted">
                    {p.municipality} {p.municipalityCode ? `(kommunenr. ${p.municipalityCode})` : ""}
                  </p>
                </div>
                <Link href={`/app/eiendommer/${p.id}`} className="text-xs text-fjord-600 hover:underline">
                  Åpne
                </Link>
              </li>
            ))}
            {properties.length === 0 && <li className="py-6 text-center text-sm text-muted">Ingen eiendommer koblet til eieren.</li>}
          </ul>
        </Card>
      )}
      {tab === "portal" && <PortalPanel owner={owner} mode={mode} />}
      {editing && (
        <OwnerDialog
          owner={owner}
          properties={allProperties.filter((p) => !p.ownerId || p.ownerId === owner.id)}
          selected={properties.map((p) => p.id)}
          onClose={() => {
            setEditing(false);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

function StatementPanel({ owner, statement, months, monthKey, orgName, orgNumber, mode }: { owner: Owner; statement: OwnerStatement; months: MonthSummary[]; monthKey: string; orgName: string; orgNumber: string | null; mode: "demo" | "live" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const set = (status: OwnerStatement["status"], note: string) =>
    start(async () => {
      try {
        await setStatementStatusAction(owner.id, monthKey, status);
        setMsg(note);
        router.refresh();
      } catch (e) {
        setMsg(e instanceof Error ? e.message : "Noe gikk galt");
      }
    });
  const st = statement;
  return (
    <div className="grid gap-6 xl:grid-cols-[260px_1fr]">
      <Card className="h-fit">
        <CardHeader title="Perioder" />
        <ul className="px-2 pb-2">
          {months.map((m) => (
            <li key={m.key}>
              <Link
                href={`/app/eiere/${owner.id}?maaned=${m.key}`}
                className={clsx("flex items-center justify-between rounded-xl px-3 py-2 text-sm", m.key === monthKey ? "bg-fjord-50 text-fjord-900" : "hover:bg-sand-50")}
              >
                <span>
                  {m.label}
                  <span className="block text-[11px] text-muted">{STATUS_LABEL[m.status]}</span>
                </span>
                <span className="font-medium tabular-nums">{nok(m.payout)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Badge tone={STATUS_TONE[st.status]}>{STATUS_LABEL[st.status]}</Badge>
          <div className="flex-1" />
          <a href={`/utskrift/oppgjor/${owner.id}/${monthKey}`} target="_blank" rel="noreferrer">
            <Button size="sm">
              <Printer className="h-3.5 w-3.5" />
              Skriv ut / PDF
            </Button>
          </a>
          {st.status === "draft" && (
            <Button size="sm" variant="primary" disabled={pending} onClick={() => set("approved", "Oppgjøret er godkjent og låst.")}>
              <Check className="h-3.5 w-3.5" />
              Godkjenn
            </Button>
          )}
          {st.status === "approved" && (
            <>
              <Button size="sm" disabled={pending} onClick={() => set("draft", "Tilbake til utkast.")}>
                Gjenåpne
              </Button>
              <Button size="sm" variant="primary" disabled={pending} onClick={() => set("sent", owner.portalAccess ? "Oppgjøret ligger nå i eierportalen." : "Merket som sendt.")}>
                <Send className="h-3.5 w-3.5" />
                Send til eier
              </Button>
            </>
          )}
          {st.status === "sent" && (
            <Button size="sm" variant="primary" disabled={pending} onClick={() => set("paid", "Merket som utbetalt.")}>
              <Wallet className="h-3.5 w-3.5" />
              Marker som utbetalt
            </Button>
          )}
        </div>
        {msg && <p className="mb-3 rounded-xl bg-fjord-50 px-3 py-2 text-sm text-fjord-800">{msg}{mode === "demo" ? " (demo: lagres til serveren starter på nytt)" : ""}</p>}
        <StatementDocument statement={st} owner={owner} orgName={orgName} orgNumber={orgNumber} />
      </div>
    </div>
  );
}

export function AgreementForm({ owner }: { owner: Owner }) {
  const router = useRouter();
  const [a, setA] = useState<OwnerAgreement>(owner.agreement);
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState<string | null>(null);
  const set = <K extends keyof OwnerAgreement>(k: K, v: OwnerAgreement[K]) => {
    setA((x) => ({ ...x, [k]: v }));
    setSaved(null);
  };
  // Eksempel: 10 000 kr natteleie, 1 200 kr vask, 15 % kanalprovisjon.
  const ex = { acc: 1_000_000, clean: 120_000, fee: 150_000 + 18_000 };
  const base = a.commissionBase === "accommodation" ? ex.acc : a.commissionBase === "accommodation_cleaning" ? ex.acc + ex.clean : a.commissionBase === "gross" ? ex.acc + ex.clean : ex.acc + ex.clean - ex.fee;
  const commission = Math.round((base * a.commissionPercent) / 100);
  const revenue = ex.acc + (a.cleaningFeeTo === "owner" ? ex.clean : 0);
  const channel = a.channelFeesBorneBy === "owner" ? ex.fee : 0;
  const example = revenue - channel - commission - Math.round(commission * 0.25);
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <Card>
        <CardHeader title="Forvaltningsavtale" subtitle="Styrer hvordan oppgjøret regnes ut. Endringer gjelder alle oppgjør som ikke er godkjent." />
        <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
          <Field label="Honorar" type="number" suffix="%" value={a.commissionPercent} onChange={(v) => set("commissionPercent", Number(v))} />
          <Select label="Honorar beregnes av" value={a.commissionBase} onChange={(v) => set("commissionBase", v)} options={Object.entries(COMMISSION_BASE_LABEL).map(([value, label]) => ({ value: value as OwnerAgreement["commissionBase"], label }))} />
          <Select label="Vaskegebyr tilfaller" value={a.cleaningFeeTo} onChange={(v) => set("cleaningFeeTo", v)} options={[{ value: "manager", label: "Forvalter (dekker renhold)" }, { value: "owner", label: "Eier" }]} />
          <Select label="Kanalprovisjon betales av" value={a.channelFeesBorneBy} onChange={(v) => set("channelFeesBorneBy", v)} options={[{ value: "owner", label: "Eier" }, { value: "manager", label: "Forvalter" }]} />
          <Field label="Påslag på utlegg" type="number" suffix="%" value={a.expenseMarkupPercent} onChange={(v) => set("expenseMarkupPercent", Number(v))} />
          <Field label="Fast månedshonorar (ekskl. mva)" type="number" suffix="kr" value={a.monthlyFee / 100} onChange={(v) => set("monthlyFee", Math.round(Number(v) * 100))} />
          <Select label="Inntekt tas med" value={a.recognition} onChange={(v) => set("recognition", v)} options={Object.entries(RECOGNITION_LABEL).map(([value, label]) => ({ value: value as OwnerAgreement["recognition"], label }))} />
          <Field label="Utbetalingsdag i måneden" type="number" value={a.payoutDay} onChange={(v) => set("payoutDay", Number(v))} />
          <Select
            label="Avtaletype"
            value={a.model}
            onChange={(v) => set("model", v)}
            options={[
              { value: "agent", label: "Formidling: eier er utleier, forvalter tar honorar" },
              { value: "principal", label: "Egen regning: forvalter leier inn og selger selv" },
            ]}
          />
          <Field label="Gjelder fra" type="date" value={a.validFrom} onChange={(v) => set("validFrom", v)} />
          <label className="sm:col-span-2">
            <span className="mb-1 block text-xs font-medium text-muted">Notater</span>
            <textarea value={a.notes ?? ""} onChange={(e) => set("notes", e.target.value)} rows={3} className="w-full rounded-xl border border-sand-200 px-3 py-2 text-sm outline-none focus:border-fjord-400" />
          </label>
          <div className="flex items-center justify-end gap-3 sm:col-span-2">
            {saved && <span className="text-sm text-emerald-700">{saved}</span>}
            <Button
              variant="primary"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  try {
                    await saveAgreementAction(owner.id, a);
                    setSaved("Lagret");
                    router.refresh();
                  } catch (e) {
                    setSaved(e instanceof Error ? e.message : "Kunne ikke lagre");
                  }
                })
              }
            >
              {pending ? "Lagrer …" : "Lagre avtale"}
            </Button>
          </div>
        </div>
      </Card>
      <Card className="h-fit bg-fjord-900 text-white">
        <div className="p-5">
          <p className="text-xs uppercase tracking-wider text-fjord-200">Regneeksempel</p>
          <p className="mt-1 text-sm text-fjord-100">10 000 kr natteleie, 1 200 kr vask, Airbnb-provisjon 1 680 kr</p>
          <dl className="mt-4 space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-fjord-200">Leie til eier</dt><dd className="tabular-nums">{nok2(revenue)}</dd></div>
            {channel > 0 && <div className="flex justify-between"><dt className="text-fjord-200">Kanalprovisjon</dt><dd className="tabular-nums">−{nok2(channel)}</dd></div>}
            <div className="flex justify-between"><dt className="text-fjord-200">Honorar {pctLabel(a.commissionPercent)}</dt><dd className="tabular-nums">−{nok2(commission)}</dd></div>
            <div className="flex justify-between"><dt className="text-fjord-200">Mva på honorar</dt><dd className="tabular-nums">−{nok2(Math.round(commission * 0.25))}</dd></div>
            <div className="flex justify-between border-t border-white/20 pt-2 font-semibold"><dt>Eier får</dt><dd className="tabular-nums">{nok2(example)}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-fjord-200">Forvalter sitter igjen med {nok2(commission + (a.cleaningFeeTo === "manager" ? ex.clean : 0) - (a.channelFeesBorneBy === "manager" ? ex.fee : 0))} ekskl. mva før renholdskostnad.</p>
        </div>
      </Card>
    </div>
  );
}

function PortalPanel({ owner, mode }: { owner: Owner; mode: "demo" | "live" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Card className="max-w-2xl">
      <CardHeader title="Eierportal" subtitle="Eieren logger inn og ser bookinger, belegg, oppgjør og utlegg for sine eiendommer. Ingen gjestedata utover fornavn." icon={<KeyRound className="h-4 w-4 text-fjord-500" />} />
      <div className="space-y-4 px-5 pb-5">
        <label className="flex items-center justify-between rounded-xl bg-sand-50 px-4 py-3 text-sm">
          <span>
            Tilgang til eierportalen
            <span className="block text-xs text-muted">{owner.email ? `Invitasjon sendes til ${owner.email}` : "Legg inn e-post for å invitere"}</span>
          </span>
          <Toggle
            on={owner.portalAccess}
            onChange={(v) =>
              start(async () => {
                await setPortalAccessAction(owner.id, v);
                router.refresh();
              })
            }
          />
        </label>
        <ul className="space-y-1.5 text-sm text-muted">
          <li>• Oppgjør vises i portalen først når du har sendt dem.</li>
          <li>• Eieren kan se kommende bookinger og belegg, men ikke gjestenes kontaktinfo.</li>
          <li>• Eieren kan be om å blokkere datoer for eget bruk.</li>
        </ul>
        {mode === "demo" ? (
          <a href={`/eier?eier=${owner.id}`} target="_blank" rel="noreferrer">
            <Button disabled={pending}>
              <ExternalLink className="h-4 w-4" />
              Se portalen som eieren
            </Button>
          </a>
        ) : (
          <p className="text-xs text-muted">Eieren logger inn på /eier med e-postadressen sin.</p>
        )}
      </div>
    </Card>
  );
}
