"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarRange, ExternalLink, Info, Landmark, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { updatePropertyAction } from "@/app/(app)/app/actions";
import { useAppT, useCurrency } from "@/components/app/AppI18n";
import { channelLabel, financeText } from "@/i18n/messages/app/finance";
import { rulesText, type RulesText } from "@/i18n/messages/app/rules";
import { Badge, Button, Card, CardHeader, PageHeader, Progress, Toggle } from "@/components/app/ui";
import { DK_DAY_LIMITS, type DayLimitStatus } from "@/lib/accounting/compliance";
import { deleteCustomRuleAction, saveChannelCollectsAction, saveCustomRuleAction, saveDayLimitAction } from "@/lib/accounting/compliance-actions";
import { dateLabel as formatIsoDate, numLabel } from "@/lib/accounting/format";
import { LEVY_SOURCES, type LevyStatus, type MunicipalityLevy } from "@/lib/accounting/levy-registry";
import type { ChannelId } from "@/lib/accounting/types";
import { DEFAULT_CHANNEL_COLLECTS, type ChannelCollects, type CustomLevyRule, type LevyKind } from "@/lib/accounting/visitor-levy";
import type { Currency } from "@/lib/billing/money";
import type { Country } from "@/lib/billing/tax";

export interface RulesPropertyRow {
  id: string;
  name: string;
  country: Country;
  municipality: string | null;
  municipalityCode: string | null;
  municipalitySuggested: boolean;
  registrationNumber: string;
  levy: { state: "active" | "upcoming" | "pending"; name: string; rate: string; rateKind?: LevyKind; rateValue?: number; from: string | null; custom: boolean; startConfirmed: boolean; status?: LevyStatus } | null;
  day: DayLimitStatus;
}

type SavedKey = keyof RulesText["saved"];
const EU: Country[] = ["SE", "DK", "FI"];
const input = "h-8 rounded-lg bg-white px-2.5 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400";
const CHANNELS: ChannelId[] = ["airbnb", "booking", "vrbo", "expedia", "google"];

export function RulesView(props: {
  mode: "demo" | "live";
  year: number;
  rows: RulesPropertyRow[];
  registry: MunicipalityLevy[];
  customRules: CustomLevyRule[];
  channelCollects: ChannelCollects;
  currency: Currency;
  orgVatRegistered: boolean;
}) {
  useCurrency(props.currency);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedKey | null>(null);
  const { locale } = useAppT();
  const t = rulesText[locale];
  const fin = financeText[locale];
  /** Satsen på brukerens språk (samme tekster som i månedsrapporten). */
  const rate = (kind: LevyKind | undefined, value: number | undefined, fallback: string) =>
    kind && value !== undefined ? fin.report.rate(kind, numLabel(kind === "percent" ? value * 100 : value / 100, 2)) : fallback;

  /** Kjører en lagring og viser feil eller kvittering. */
  const save = (label: SavedKey, fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setError(null);
      setSaved(null);
      const res = await fn();
      if (!res.ok) setError(res.error ? (t.serverErrors[res.error] ?? res.error) : t.saveFailed);
      else {
        setSaved(label);
        router.refresh();
      }
    });

  const withLevy = props.rows.filter((r) => r.levy && r.levy.state !== "pending");
  const noMunicipality = props.rows.filter((r) => r.country === "NO" && !r.municipalityCode);
  const nearLimit = props.rows.filter((r) => r.day.level === "near" || r.day.level === "reached");
  const danish = props.rows.some((r) => r.country === "DK");
  const hasEu = props.rows.some((r) => EU.includes(r.country));

  return (
    <div>
      <PageHeader title={t.title} translated />

      {(error || saved) && (
        <p role="status" className={`mb-4 rounded-xl px-3 py-2 text-sm ${error ? "bg-rose-50 text-rose-700" : "bg-fjord-50 text-fjord-800"}`}>
          {error ?? `${saved ? t.saved[saved] : ""}${props.mode === "demo" ? ` ${t.demoSaved}` : ""}`}
        </p>
      )}

      <div className="mb-6 grid gap-3 md:grid-cols-3">
        <Card className="flex items-start gap-3 p-4">
          <Landmark className="mt-0.5 h-5 w-5 text-fjord-500" />
          <div>
            <p className="text-sm font-semibold">
              {t.cards.withLevy(withLevy.length)}
            </p>
            <p className="text-xs text-muted">
              {t.cards.reportUnder}{" "}
              <Link href="/app/okonomi?fane=besoksbidrag" className="text-fjord-600 hover:underline">{t.cards.financeLink}</Link>.
            </p>
          </div>
        </Card>
        <Card className="flex items-start gap-3 p-4">
          <ShieldCheck className={`mt-0.5 h-5 w-5 ${noMunicipality.length ? "text-sol-500" : "text-emerald-600"}`} />
          <div>
            <p className="text-sm font-semibold">{noMunicipality.length ? t.cards.missingMunicipality(noMunicipality.length) : t.cards.municipalityOk}</p>
            <p className="text-xs text-muted">{t.cards.municipalityHint}</p>
          </div>
        </Card>
        <Card className="flex items-start gap-3 p-4">
          <CalendarRange className={`mt-0.5 h-5 w-5 ${nearLimit.length ? "text-sol-500" : "text-fjord-500"}`} />
          <div>
            <p className="text-sm font-semibold">{nearLimit.length ? t.cards.nearLimit(nearLimit.length) : t.cards.dayCounter(props.year)}</p>
            <p className="text-xs text-muted">{t.cards.dayHint}</p>
          </div>
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader title={t.table.title} subtitle={t.table.sub} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead>
              <tr className="border-y border-sand-200 text-left text-xs text-muted">
                <th className="px-5 py-2.5 font-medium">{t.table.property}</th>
                <th className="px-3 py-2.5 font-medium">{t.table.munNo}</th>
                <th className="px-3 py-2.5 font-medium">{t.table.regNo}</th>
                <th className="px-3 py-2.5 font-medium">{t.table.localLevy}</th>
                <th className="px-3 py-2.5 font-medium">{t.table.rentedIn(props.year)}</th>
                <th className="px-5 py-2.5 font-medium">{t.table.dayLimit}</th>
              </tr>
            </thead>
            <tbody>
              {props.rows.map((p) => (
                <tr key={p.id} className="border-b border-sand-100 align-middle">
                  <td className="px-5 py-3">
                    <Link href={`/app/eiendommer/${p.id}`} className="font-medium hover:underline">{p.name}</Link>
                    <p className="text-xs text-muted">
                      {[p.municipality, t.countries[p.country]].filter(Boolean).join(", ")}
                    </p>
                  </td>
                  <td className="px-3 py-3">
                    {p.country === "NO" ? (
                      <>
                        <input
                          key={`${p.id}-${p.municipalityCode ?? ""}`}
                          defaultValue={p.municipalityCode ?? ""}
                          inputMode="numeric"
                          maxLength={4}
                          placeholder={t.table.munPh}
                          aria-label={t.table.munAria(p.name)}
                          disabled={pending}
                          onBlur={(e) => {
                            const v = e.target.value.trim();
                            if (v === (p.municipalitySuggested ? "" : p.municipalityCode ?? "")) return;
                            const name = props.registry.find((m) => m.code === v)?.name;
                            save("municipalityCode", () => updatePropertyAction(p.id, { municipalityCode: v, ...(name ? { municipality: name } : {}) }));
                          }}
                          className={`${input} w-28`}
                        />
                        {p.municipalitySuggested && (
                          <button
                            type="button"
                            className="mt-1 block cursor-pointer text-xs text-fjord-600 hover:underline"
                            onClick={() => save("municipalityCode", () => updatePropertyAction(p.id, { municipalityCode: p.municipalityCode ?? "", municipality: p.municipality ?? undefined }))}
                          >
                            {t.table.suggested}
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="text-xs text-muted">{t.table.onlyNorway}</span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <input
                      key={`${p.id}-${p.registrationNumber}`}
                      defaultValue={p.registrationNumber}
                      maxLength={60}
                      placeholder={t.table.regPh}
                      aria-label={t.table.regAria(p.name)}
                      disabled={pending}
                      onBlur={(e) => {
                        const v = e.target.value.trim();
                        if (v !== p.registrationNumber) save("registrationNumber", () => updatePropertyAction(p.id, { registrationNumber: v }));
                      }}
                      className={`${input} w-44`}
                    />
                  </td>
                  <td className="px-3 py-3">
                    {!p.levy ? (
                      <span className="text-xs text-muted">{t.table.none}</span>
                    ) : p.levy.state === "pending" ? (
                      <>
                        <Badge tone="neutral">{p.levy.status === "approved" ? t.table.approvedNotStarted : fin.labels.levyStatus[p.levy.status ?? "applied"]}</Badge>
                        <p className="mt-1 text-xs text-muted">{t.table.notCalculated}</p>
                      </>
                    ) : (
                      <>
                        <Badge tone={p.levy.state === "active" ? "amber" : "blue"}>
                          {p.levy.state === "active" ? t.table.rateNow(rate(p.levy.rateKind, p.levy.rateValue, p.levy.rate)) : t.table.rateFrom(rate(p.levy.rateKind, p.levy.rateValue, p.levy.rate), formatIsoDate(p.levy.from!))}
                        </Badge>
                        <p className="mt-1 text-xs text-muted">
                          {p.levy.custom ? t.table.customRule : p.levy.startConfirmed ? p.levy.name : t.table.startUnconfirmed}
                        </p>
                      </>
                    )}
                  </td>
                  <td className="px-3 py-3 tabular-nums">
                    {t.table.nights(p.day.nights)}
                    {p.day.limit > 0 && (
                      <>
                        <Progress value={Math.min(100, p.day.pct)} className="mt-1 w-28" color={p.day.level === "reached" ? "bg-rose-500" : p.day.level === "near" ? "bg-sol-400" : "bg-fjord-500"} />
                        <p className="mt-0.5 text-xs text-muted">{p.day.level === "reached" ? t.table.limitReached : t.table.remaining(p.day.remaining)}</p>
                      </>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <select
                      value={p.day.limit}
                      disabled={pending}
                      onChange={(e) => save("dayLimit", () => saveDayLimitAction(p.id, Number(e.target.value)))}
                      className="h-8 cursor-pointer rounded-lg bg-white px-2 text-sm ring-1 ring-sand-300 outline-none"
                      aria-label={t.table.dayLimitAria(p.name)}
                    >
                      <option value={0}>{t.table.none}</option>
                      {DK_DAY_LIMITS.map((n) => (
                        <option key={n} value={n}>{t.table.days(n)}</option>
                      ))}
                      {p.day.limit > 0 && !(DK_DAY_LIMITS as readonly number[]).includes(p.day.limit) && <option value={p.day.limit}>{t.table.days(p.day.limit)}</option>}
                    </select>
                  </td>
                </tr>
              ))}
              {props.rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-muted">{t.table.empty}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="px-5 py-3 text-xs text-muted">{t.table.counterNote}</p>
      </Card>

      <div className="mb-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader title={t.registry.title} subtitle={t.registry.sub} icon={<Landmark className="h-4 w-4 text-fjord-500" />} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-y border-sand-200 text-left text-xs text-muted">
                  <th className="px-5 py-2 font-medium">{t.registry.municipality}</th>
                  <th className="px-3 py-2 font-medium">{t.registry.status}</th>
                  <th className="px-3 py-2 font-medium">{t.registry.validFrom}</th>
                  <th className="px-3 py-2 font-medium">{t.registry.lastChecked}</th>
                  <th className="px-5 py-2 font-medium">{t.registry.source}</th>
                </tr>
              </thead>
              <tbody>
                {props.registry.map((m) => {
                  const overridden = props.customRules.some((c) => !c.propertyIds.length && c.municipalityCode === m.code);
                  return (
                    <tr key={m.code} className="border-b border-sand-100 align-top">
                      <td className="px-5 py-2.5">
                        <span className="font-medium">{m.name}</span> <span className="text-xs text-muted">{m.code}</span>
                        {m.note && <p className="text-xs text-muted">{t.registry.notes[m.note] ?? m.note}</p>}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge tone={m.status === "in_force" ? "green" : m.status === "approved" ? (m.validFrom ? "amber" : "neutral") : "neutral"}>
                          {m.status === "approved" && !m.validFrom ? t.table.approvedNotStarted : fin.labels.levyStatus[m.status]}
                        </Badge>
                        {overridden && <p className="mt-1 text-xs text-muted">{t.registry.customUsed}</p>}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">
                        {m.validFrom ? formatIsoDate(m.validFrom) : "–"}
                        {m.validFrom && !m.startConfirmed && <p className="text-xs text-muted">{t.registry.unconfirmed}</p>}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums text-muted">{formatIsoDate(m.checkedAt)}</td>
                      <td className="px-5 py-2.5">
                        <a href={m.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-fjord-600 hover:underline">
                          {t.registry.source} <ExternalLink className="h-3 w-3" />
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="px-5 py-3 text-xs text-muted">
            {t.registry.note}{" "}
            {LEVY_SOURCES.map((s, i) => (
              <span key={s.url}>
                {i > 0 && " · "}
                <a href={s.url} target="_blank" rel="noreferrer" className="text-fjord-600 hover:underline">{s.label}</a>
              </span>
            ))}
          </p>
        </Card>

        <Card className="h-fit">
          <CardHeader title={t.collect.title} subtitle={t.collect.sub} />
          <ul className="divide-y divide-sand-100 border-t border-sand-200">
            {CHANNELS.map((c) => {
              const on = props.channelCollects[c] ?? DEFAULT_CHANNEL_COLLECTS[c];
              return (
                <li key={c} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                  <span>
                    {channelLabel(fin, c)}
                    <span className="block text-xs text-muted">{on ? t.collect.channelCollects : t.collect.guestPaysYou}</span>
                  </span>
                  <Toggle on={on} label={t.collect.toggle(channelLabel(fin, c))} onChange={(v) => save("channels", () => saveChannelCollectsAction({ ...props.channelCollects, [c]: v }))} />
                </li>
              );
            })}
          </ul>
          <p className="px-5 py-3 text-xs text-muted">
            {props.orgVatRegistered
              ? t.collect.vatRegistered
              : t.collect.notVatRegistered}{" "}
            {t.collect.directAlways}
          </p>
        </Card>
      </div>

      <CustomRules rules={props.customRules} rows={props.rows} currency={props.currency} pending={pending} save={save} t={t} rate={rate} />

      <Card className="flex items-start gap-3 p-5 text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-fjord-500" />
        <div className="space-y-1.5 text-muted">
          <p>
            <b className="text-ink">{t.info.norway}</b> {t.info.norwayText}
          </p>
          {danish && (
            <p>
              <b className="text-ink">{t.info.denmark}</b> {t.info.denmarkText}{" "}
              <a href="https://skat.dk/borger/bolig-og-ejendomme/udlejning-af-bolig" target="_blank" rel="noreferrer" className="text-fjord-600 hover:underline">{t.info.denmarkLink}</a>
            </p>
          )}
          {hasEu && (
            <p>
              <b className="text-ink">{t.info.registration}</b> {t.info.registrationText}{" "}
              <a href="https://eur-lex.europa.eu/eli/reg/2024/1028" target="_blank" rel="noreferrer" className="text-fjord-600 hover:underline">{t.info.registrationLink}</a>
            </p>
          )}
          <p className="text-xs">{t.info.disclaimer}</p>
        </div>
      </Card>
    </div>
  );
}

const KINDS: LevyKind[] = ["percent", "per_night", "per_guest_night"];

function CustomRules({ rules, rows, currency, pending, save, t: all, rate }: { rules: CustomLevyRule[]; rows: RulesPropertyRow[]; currency: Currency; pending: boolean; save: (label: SavedKey, fn: () => Promise<{ ok: boolean; error?: string }>) => void; t: RulesText; rate: (kind: LevyKind, value: number, fallback: string) => string }) {
  const t = all.custom;
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", municipalityCode: "", propertyId: "", kind: "percent" as LevyKind, value: "", validFrom: "", validTo: "", maxNights: "" });
  const set = (patch: Partial<typeof f>) => setF({ ...f, ...patch });
  const scope = (r: CustomLevyRule) =>
    r.propertyIds.length ? r.propertyIds.map((id) => rows.find((p) => p.id === id)?.name ?? t.unknownProperty).join(", ") : t.scopeMunicipality(r.municipalityCode);
  const label = "block text-xs text-muted";

  return (
    <Card className="mb-6">
      <CardHeader
        title={t.title}
        subtitle={t.sub}
        action={
          !open ? (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              {t.add}
            </Button>
          ) : undefined
        }
      />
      {rules.length > 0 && (
        <ul className="divide-y divide-sand-100 border-t border-sand-200">
          {rules.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-5 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{r.name}</p>
                <p className="text-xs text-muted">
                  {rate(r.kind, r.kind === "percent" ? r.value / 100 : r.value, "")}
                  {r.kind !== "percent" && ` (${currency})`} · {scope(r)} · {t.from(formatIsoDate(r.validFrom))}
                  {r.validTo && ` ${t.to(formatIsoDate(r.validTo))}`}
                  {r.maxNights && ` · ${t.maxNights(r.maxNights)}`}
                </p>
              </div>
              <Button size="sm" variant="ghost" disabled={pending} aria-label={t.deleteAria(r.name)} onClick={() => save("deleted", () => deleteCustomRuleAction(r.id))}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <form
          className="grid gap-3 border-t border-sand-200 p-5 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            save("levy", async () => {
              const res = await saveCustomRuleAction({
                name: f.name,
                municipalityCode: f.propertyId ? null : f.municipalityCode,
                propertyIds: f.propertyId ? [f.propertyId] : [],
                kind: f.kind,
                value: Number(f.value.replace(",", ".")),
                validFrom: f.validFrom,
                validTo: f.validTo || null,
                maxNights: f.maxNights ? Number(f.maxNights) : null,
              });
              if (res.ok) {
                setOpen(false);
                setF({ name: "", municipalityCode: "", propertyId: "", kind: "percent", value: "", validFrom: "", validTo: "", maxNights: "" });
              }
              return res;
            });
          }}
        >
          <label className={label}>
            {t.name}
            <input required value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder={t.namePh} className={`${input} mt-1 w-full text-ink`} />
          </label>
          <label className={label}>
            {t.applies}
            <select value={f.propertyId} onChange={(e) => set({ propertyId: e.target.value })} className={`${input} mt-1 w-full text-ink`}>
              <option value="">{t.allInMunicipality}</option>
              {rows.map((p) => (
                <option key={p.id} value={p.id}>{t.only(p.name)}</option>
              ))}
            </select>
          </label>
          {!f.propertyId && (
            <label className={label}>
              {t.municipalityNumber}
              <input required value={f.municipalityCode} onChange={(e) => set({ municipalityCode: e.target.value })} placeholder={t.municipalityPh} className={`${input} mt-1 w-full text-ink`} />
            </label>
          )}
          <label className={label}>
            {t.type}
            <select value={f.kind} onChange={(e) => set({ kind: e.target.value as LevyKind })} className={`${input} mt-1 w-full text-ink`}>
              {KINDS.map((k) => (
                <option key={k} value={k}>{t.kinds[k]}</option>
              ))}
            </select>
          </label>
          <label className={label}>
            {f.kind === "percent" ? t.ratePct : t.amount(currency)}
            <input required inputMode="decimal" value={f.value} onChange={(e) => set({ value: e.target.value })} className={`${input} mt-1 w-full text-ink`} />
          </label>
          <label className={label}>
            {t.validFrom}
            <input required type="date" value={f.validFrom} onChange={(e) => set({ validFrom: e.target.value })} className={`${input} mt-1 w-full text-ink`} />
          </label>
          <label className={label}>
            {t.validTo}
            <input type="date" value={f.validTo} onChange={(e) => set({ validTo: e.target.value })} className={`${input} mt-1 w-full text-ink`} />
          </label>
          <label className={label}>
            {t.maxNightsLabel}
            <input inputMode="numeric" value={f.maxNights} onChange={(e) => set({ maxNights: e.target.value })} placeholder={t.maxNightsPh} className={`${input} mt-1 w-full text-ink`} />
          </label>
          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
            <Button type="submit" variant="primary" disabled={pending}>{t.save}</Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>{t.cancel}</Button>
          </div>
        </form>
      )}
      <p className="border-t border-sand-200 px-5 py-3 text-xs text-muted">
        {t.note}
      </p>
    </Card>
  );
}
