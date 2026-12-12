"use client";

import clsx from "clsx";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Building2, Check, ChevronRight, ExternalLink, Home, KeyRound, Mail, Plus, Printer, Send, User, Wallet, X } from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader, Photo, Stat, Tabs, Toggle } from "@/components/app/ui";
import { StatementDocument } from "@/components/accounting/StatementDocument";
import { useAppT, useCurrency } from "@/components/app/AppI18n";
import { financeError, financeText } from "@/i18n/messages/app/finance";
import { ownersText } from "@/i18n/messages/app/owners";
import { saveAgreementAction, saveOwnerAction, setPortalAccessAction, setStatementStatusAction } from "@/lib/accounting/actions";
import { currencySymbol, dateLabel as formatIsoDate, monthLabel as monthName, nok, nok2, pctLabel } from "@/lib/accounting/format";
import { STATUS_TONE } from "@/lib/accounting/labels";

const useT = () => ownersText[useAppT().locale];
/** Feil fra serveren: kjente meldinger oversettes, ellers vises de som de er. */
const useErr = () => {
  const { locale } = useAppT();
  return (e: unknown, fallback: string) => financeError(financeText[locale], e instanceof Error ? e.message : null, fallback);
};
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

export function OwnersList({ rows, unassigned, monthLabel, prevLabel, currency }: { rows: OwnerRow[]; unassigned: AcctProperty[]; monthLabel: string; prevLabel: string; mode: "demo" | "live"; currency?: string }) {
  useCurrency(currency);
  const [creating, setCreating] = useState(false);
  const totalPrev = rows.reduce((s, r) => s + Math.max(0, r.previous.totals.payout), 0);
  const fees = rows.reduce((s, r) => s + r.current.totals.commission + r.current.totals.monthlyFee, 0);
  const drafts = rows.filter((r) => r.previous.status === "draft" || r.previous.status === "approved").length;
  const all = useT();
  const t = all.list;
  return (
    <div>
      <PageHeader
        title={all.title}
        translated
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" />
            {t.add}
          </Button>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label={t.toPayFor(prevLabel.toLowerCase())} value={nok(totalPrev)} hint={t.notSent(drafts)} />
        <Stat label={t.feeFor(monthLabel.toLowerCase())} value={nok(fees)} hint={t.feeHint} />
        <Stat label={t.portalAccess} value={t.ofTotal(rows.filter((r) => r.owner.portalAccess).length, rows.length)} />
        <Stat label={t.noOwner} value={unassigned.length} hint={t.noOwnerHint} />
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
                      {t.commissionLine(pctLabel(owner.agreement.commissionPercent), all.labels.commissionBase[owner.agreement.commissionBase].toLowerCase())}
                      {owner.agreement.monthlyFee ? ` + ${t.perMonth(nok(owner.agreement.monthlyFee))}` : ""}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted transition group-hover:translate-x-0.5" />
              </div>
              <div className="mt-4 flex -space-x-2">
                {properties.map((p) => (p.image ? <Photo key={p.id} src={p.image} alt={p.nickname} className="h-8 w-8 rounded-lg ring-2 ring-white" /> : null))}
                <span className="pl-4 text-xs text-muted self-center">{properties.map((p) => p.nickname).join(", ") || t.noProperties}</span>
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <dt className="text-muted">{prevLabel}</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{nok(previous.totals.payout)}</dd>
                  <dd className="mt-1">
                    <Badge tone={STATUS_TONE[previous.status]}>{all.labels.status[previous.status]}</Badge>
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">{t.soFar(monthLabel)}</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{nok(current.totals.payout)}</dd>
                  <dd className="mt-1 text-muted">{t.bookings(current.totals.bookings)}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t.thisYear}</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{nok(ytdPayout)}</dd>
                  <dd className="mt-1 text-muted">{owner.portalAccess ? t.hasPortal : t.noPortal}</dd>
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
  const all = useT();
  const t = all.dialog;
  const err = useErr();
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
        setError(err(e, all.generic));
      }
    });
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4" role="dialog" aria-modal>
      <Card className="max-h-[90vh] w-full max-w-lg overflow-y-auto">
        <CardHeader title={owner ? t.edit : t.add} action={<button onClick={onClose} aria-label={all.close} className="cursor-pointer text-muted hover:text-ink"><X className="h-4 w-4" /></button>} />
        <div className="space-y-3 px-5 pb-5">
          <div className="flex gap-2">
            {(["person", "company"] as const).map((k) => (
              <button key={k} onClick={() => set("kind", k)} className={clsx("flex-1 cursor-pointer rounded-xl border px-3 py-2 text-sm", form.kind === k ? "border-fjord-500 bg-fjord-50 text-fjord-800" : "border-sand-200")}>
                {k === "person" ? t.person : t.company}
              </button>
            ))}
          </div>
          <Field label={t.name} value={form.name} onChange={(v) => set("name", v)} autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.email} type="email" value={form.email} onChange={(v) => set("email", v)} />
            <Field label={t.phone} value={form.phone} onChange={(v) => set("phone", v)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.bankAccount} value={form.bankAccount} onChange={(v) => set("bankAccount", v)} placeholder="1234.56.78901" />
            {form.kind === "company" && <Field label={t.orgNo} value={form.orgNumber} onChange={(v) => set("orgNumber", v)} />}
          </div>
          <Field label={t.address} value={form.address} onChange={(v) => set("address", v)} />
          {form.kind === "company" && (
            <label className="flex items-center justify-between rounded-xl bg-sand-50 px-3 py-2 text-sm">
              {t.vatRegistered}
              <Toggle on={form.vatRegistered} onChange={(v) => set("vatRegistered", v)} />
            </label>
          )}
          {properties.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted">{t.properties}</p>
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
            <Button onClick={onClose}>{all.cancel}</Button>
            <Button variant="primary" onClick={submit} disabled={pending || !form.name.trim()}>
              {pending ? all.saving : all.save}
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
  const all = useT();
  const t = all.detail;
  return (
    <div>
      <div className="mb-2 text-xs text-muted">
        <Link href="/app/eiere" className="hover:text-ink">
          {all.title}
        </Link>{" "}
        / {owner.name}
      </div>
      <PageHeader
        title={owner.name}
        translated
        subtitle={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {owner.email && (
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3.5 w-3.5" />
                {owner.email}
              </span>
            )}
            {owner.bankAccount && <span>{t.account(owner.bankAccount)}</span>}
            {owner.orgNumber && <span>{t.orgNo(owner.orgNumber)}</span>}
            <span>{t.ownerSince(formatIsoDate(owner.createdAt))}</span>
          </span>
        }
        actions={
          <>
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                { id: "oppgjor", label: t.tabs.statement },
                { id: "avtale", label: t.tabs.agreement },
                { id: "eiendommer", label: t.tabs.properties, count: properties.length },
                { id: "portal", label: t.tabs.portal },
              ]}
            />
            <Button onClick={() => setEditing(true)}>{t.edit}</Button>
          </>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label={t.toPay(monthName(statement.period.from).toLowerCase())} value={nok(statement.totals.payout)} hint={all.labels.status[statement.status]} />
        <Stat label={t.revenue} value={nok(statement.totals.revenue)} hint={t.revenueHint(statement.totals.bookings, statement.totals.nights)} />
        <Stat label={t.fee} value={nok(statement.totals.commission + statement.totals.monthlyFee)} hint={t.exVat} />
        <Stat label={t.toOwnerIn(monthKey.slice(0, 4))} value={nok(ytd)} hint={t.sumShown} />
      </div>

      {tab === "oppgjor" && <StatementPanel owner={owner} statement={statement} months={months} monthKey={monthKey} orgName={orgName} orgNumber={orgNumber} mode={mode} />}
      {tab === "avtale" && <AgreementForm owner={owner} />}
      {tab === "eiendommer" && (
        <Card>
          <CardHeader title={t.properties} subtitle={t.propertiesSub} />
          <ul className="divide-y divide-sand-100 px-5 pb-3">
            {properties.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-3">
                {p.image ? <Photo src={p.image} alt="" className="h-10 w-10 rounded-lg" /> : <Home className="h-5 w-5 text-muted" />}
                <div className="flex-1">
                  <p className="font-medium">{p.name}</p>
                  <p className="text-xs text-muted">
                    {p.municipality} {p.municipalityCode ? t.munNo(p.municipalityCode) : ""}
                  </p>
                </div>
                <Link href={`/app/eiendommer/${p.id}`} className="text-xs text-fjord-600 hover:underline">
                  {t.open}
                </Link>
              </li>
            ))}
            {properties.length === 0 && <li className="py-6 text-center text-sm text-muted">{t.noProperties}</li>}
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
  const all = useT();
  const t = all.statementPanel;
  const err = useErr();
  const set = (status: OwnerStatement["status"], note: string) =>
    start(async () => {
      try {
        await setStatementStatusAction(owner.id, monthKey, status);
        setMsg(note);
        router.refresh();
      } catch (e) {
        setMsg(err(e, all.generic));
      }
    });
  const st = statement;
  return (
    <div className="grid gap-6 xl:grid-cols-[260px_1fr]">
      <Card className="h-fit">
        <CardHeader title={t.periods} />
        <ul className="px-2 pb-2">
          {months.map((m) => (
            <li key={m.key}>
              <Link
                href={`/app/eiere/${owner.id}?maaned=${m.key}`}
                className={clsx("flex items-center justify-between rounded-xl px-3 py-2 text-sm", m.key === monthKey ? "bg-fjord-50 text-fjord-900" : "hover:bg-sand-50")}
              >
                <span>
                  {m.label}
                  <span className="block text-[11px] text-muted">{all.labels.status[m.status]}</span>
                </span>
                <span className="font-medium tabular-nums">{nok(m.payout)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Badge tone={STATUS_TONE[st.status]}>{all.labels.status[st.status]}</Badge>
          <div className="flex-1" />
          <a href={`/utskrift/oppgjor/${owner.id}/${monthKey}`} target="_blank" rel="noreferrer">
            <Button size="sm">
              <Printer className="h-3.5 w-3.5" />
              {t.print}
            </Button>
          </a>
          {st.status === "draft" && (
            <Button size="sm" variant="primary" disabled={pending} onClick={() => set("approved", t.approved)}>
              <Check className="h-3.5 w-3.5" />
              {t.approve}
            </Button>
          )}
          {st.status === "approved" && (
            <>
              <Button size="sm" disabled={pending} onClick={() => set("draft", t.backToDraft)}>
                {t.reopen}
              </Button>
              <Button size="sm" variant="primary" disabled={pending} onClick={() => set("sent", owner.portalAccess ? t.sentPortal : t.markedSent)}>
                <Send className="h-3.5 w-3.5" />
                {t.send}
              </Button>
            </>
          )}
          {st.status === "sent" && (
            <Button size="sm" variant="primary" disabled={pending} onClick={() => set("paid", t.markedPaid)}>
              <Wallet className="h-3.5 w-3.5" />
              {t.markPaid}
            </Button>
          )}
        </div>
        {msg && <p className="mb-3 rounded-xl bg-fjord-50 px-3 py-2 text-sm text-fjord-800">{msg}{mode === "demo" ? t.demoSuffix : ""}</p>}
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
  const all = useT();
  const t = all.agreement;
  const err = useErr();
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <Card>
        <CardHeader title={t.title} subtitle={t.sub} />
        <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
          <Field label={t.fee} type="number" suffix="%" value={a.commissionPercent} onChange={(v) => set("commissionPercent", Number(v))} />
          <Select label={t.feeBase} value={a.commissionBase} onChange={(v) => set("commissionBase", v)} options={Object.entries(all.labels.commissionBase).map(([value, label]) => ({ value: value as OwnerAgreement["commissionBase"], label }))} />
          <Select label={t.cleaningTo} value={a.cleaningFeeTo} onChange={(v) => set("cleaningFeeTo", v)} options={[{ value: "manager", label: t.managerCleans }, { value: "owner", label: t.owner }]} />
          <Select label={t.channelBy} value={a.channelFeesBorneBy} onChange={(v) => set("channelFeesBorneBy", v)} options={[{ value: "owner", label: t.owner }, { value: "manager", label: t.manager }]} />
          <Field label={t.markup} type="number" suffix="%" value={a.expenseMarkupPercent} onChange={(v) => set("expenseMarkupPercent", Number(v))} />
          <Field label={t.monthlyFee} type="number" suffix={currencySymbol()} value={a.monthlyFee / 100} onChange={(v) => set("monthlyFee", Math.round(Number(v) * 100))} />
          <Select label={t.recognition} value={a.recognition} onChange={(v) => set("recognition", v)} options={Object.entries(all.labels.recognition).map(([value, label]) => ({ value: value as OwnerAgreement["recognition"], label }))} />
          <Field label={t.payoutDay} type="number" value={a.payoutDay} onChange={(v) => set("payoutDay", Number(v))} />
          <Select
            label={t.model}
            value={a.model}
            onChange={(v) => set("model", v)}
            options={[
              { value: "agent", label: t.agent },
              { value: "principal", label: t.principal },
            ]}
          />
          <Field label={t.validFrom} type="date" value={a.validFrom} onChange={(v) => set("validFrom", v)} />
          <label className="sm:col-span-2">
            <span className="mb-1 block text-xs font-medium text-muted">{t.notes}</span>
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
                    setSaved(t.saved);
                    router.refresh();
                  } catch (e) {
                    setSaved(err(e, t.saveFailed));
                  }
                })
              }
            >
              {pending ? all.saving : t.saveAgreement}
            </Button>
          </div>
        </div>
      </Card>
      <Card className="h-fit bg-fjord-900 text-white">
        <div className="p-5">
          <p className="text-xs uppercase tracking-wider text-fjord-200">{t.example}</p>
          <p className="mt-1 text-sm text-fjord-100">{t.exampleText(nok(ex.acc), nok(ex.clean), nok(ex.fee))}</p>
          <dl className="mt-4 space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-fjord-200">{t.rentToOwner}</dt><dd className="tabular-nums">{nok2(revenue)}</dd></div>
            {channel > 0 && <div className="flex justify-between"><dt className="text-fjord-200">{t.channelFee}</dt><dd className="tabular-nums">−{nok2(channel)}</dd></div>}
            <div className="flex justify-between"><dt className="text-fjord-200">{t.feePct(pctLabel(a.commissionPercent))}</dt><dd className="tabular-nums">−{nok2(commission)}</dd></div>
            <div className="flex justify-between"><dt className="text-fjord-200">{t.vatOnFee}</dt><dd className="tabular-nums">−{nok2(Math.round(commission * 0.25))}</dd></div>
            <div className="flex justify-between border-t border-white/20 pt-2 font-semibold"><dt>{t.ownerGets}</dt><dd className="tabular-nums">{nok2(example)}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-fjord-200">{t.managerKeeps(nok2(commission + (a.cleaningFeeTo === "manager" ? ex.clean : 0) - (a.channelFeesBorneBy === "manager" ? ex.fee : 0)))}</p>
        </div>
      </Card>
    </div>
  );
}

function PortalPanel({ owner, mode }: { owner: Owner; mode: "demo" | "live" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const t = useT().portalPanel;
  return (
    <Card className="max-w-2xl">
      <CardHeader title={t.title} subtitle={t.sub} icon={<KeyRound className="h-4 w-4 text-fjord-500" />} />
      <div className="space-y-4 px-5 pb-5">
        <label className="flex items-center justify-between rounded-xl bg-sand-50 px-4 py-3 text-sm">
          <span>
            {t.access}
            <span className="block text-xs text-muted">{owner.email ? t.inviteTo(owner.email) : t.addEmail}</span>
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
          <li>• {t.bullet1}</li>
          <li>• {t.bullet2}</li>
          <li>• {t.bullet3}</li>
        </ul>
        {mode === "demo" ? (
          <a href={`/eier?eier=${owner.id}`} target="_blank" rel="noreferrer">
            <Button disabled={pending}>
              <ExternalLink className="h-4 w-4" />
              {t.viewAs}
            </Button>
          </a>
        ) : (
          <p className="text-xs text-muted">{t.loginInfo}</p>
        )}
      </div>
    </Card>
  );
}
