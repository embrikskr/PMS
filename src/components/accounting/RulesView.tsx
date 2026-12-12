"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarRange, ExternalLink, Info, Landmark, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { updatePropertyAction } from "@/app/(app)/app/actions";
import { useCurrency } from "@/components/app/AppI18n";
import { Badge, Button, Card, CardHeader, PageHeader, Progress, Toggle } from "@/components/app/ui";
import { DK_DAY_LIMITS, type DayLimitStatus } from "@/lib/accounting/compliance";
import { deleteCustomRuleAction, saveChannelCollectsAction, saveCustomRuleAction, saveDayLimitAction } from "@/lib/accounting/compliance-actions";
import { CHANNEL_LABEL } from "@/lib/accounting/labels";
import { LEVY_SOURCES, LEVY_STATUS_LABEL, type LevyStatus, type MunicipalityLevy } from "@/lib/accounting/levy-registry";
import { formatIsoDate } from "@/lib/accounting/period";
import type { ChannelId } from "@/lib/accounting/types";
import { DEFAULT_CHANNEL_COLLECTS, rateLabel, type ChannelCollects, type CustomLevyRule, type LevyKind } from "@/lib/accounting/visitor-levy";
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
  levy: { state: "active" | "upcoming" | "pending"; name: string; rate: string; from: string | null; custom: boolean; startConfirmed: boolean; status?: LevyStatus } | null;
  day: DayLimitStatus;
}

const COUNTRY_NAME: Record<Country, string> = { NO: "Norge", SE: "Sverige", DK: "Danmark", FI: "Finland" };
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
  const [saved, setSaved] = useState<string | null>(null);

  /** Kjører en lagring og viser feil eller kvittering. */
  const save = (label: string, fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setError(null);
      setSaved(null);
      const res = await fn();
      if (!res.ok) setError(res.error ?? "Kunne ikke lagre.");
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
      <PageHeader title="Regler og registrering" />

      {(error || saved) && (
        <p role="status" className={`mb-4 rounded-xl px-3 py-2 text-sm ${error ? "bg-rose-50 text-rose-700" : "bg-fjord-50 text-fjord-800"}`}>
          {error ?? `${saved} er lagret.${props.mode === "demo" ? " Demo: lagres til serveren starter på nytt." : ""}`}
        </p>
      )}

      <div className="mb-6 grid gap-3 md:grid-cols-3">
        <Card className="flex items-start gap-3 p-4">
          <Landmark className="mt-0.5 h-5 w-5 text-fjord-500" />
          <div>
            <p className="text-sm font-semibold">
              {withLevy.length} {withLevy.length === 1 ? "eiendom" : "eiendommer"} med lokal avgift
            </p>
            <p className="text-xs text-muted">
              Månedsrapport per kommune ligger under{" "}
              <Link href="/app/okonomi?fane=besoksbidrag" className="text-fjord-600 hover:underline">Økonomi</Link>.
            </p>
          </div>
        </Card>
        <Card className="flex items-start gap-3 p-4">
          <ShieldCheck className={`mt-0.5 h-5 w-5 ${noMunicipality.length ? "text-sol-500" : "text-emerald-600"}`} />
          <div>
            <p className="text-sm font-semibold">{noMunicipality.length ? `${noMunicipality.length} norske eiendommer mangler kommune` : "Kommune er lagt inn"}</p>
            <p className="text-xs text-muted">Kommunenummeret avgjør om besøksbidrag beregnes.</p>
          </div>
        </Card>
        <Card className="flex items-start gap-3 p-4">
          <CalendarRange className={`mt-0.5 h-5 w-5 ${nearLimit.length ? "text-sol-500" : "text-fjord-500"}`} />
          <div>
            <p className="text-sm font-semibold">{nearLimit.length ? `${nearLimit.length} nær eller over dagsgrensen` : `Dagsteller for ${props.year}`}</p>
            <p className="text-xs text-muted">Utleide netter i kalenderåret, fra bookingene dine.</p>
          </div>
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader title="Eiendommer" subtitle="Endringer lagres når du forlater feltet" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead>
              <tr className="border-y border-sand-200 text-left text-xs text-muted">
                <th className="px-5 py-2.5 font-medium">Eiendom</th>
                <th className="px-3 py-2.5 font-medium">Kommunenr.</th>
                <th className="px-3 py-2.5 font-medium">Registreringsnummer</th>
                <th className="px-3 py-2.5 font-medium">Lokal avgift</th>
                <th className="px-3 py-2.5 font-medium">Utleid i {props.year}</th>
                <th className="px-5 py-2.5 font-medium">Dagsgrense</th>
              </tr>
            </thead>
            <tbody>
              {props.rows.map((p) => (
                <tr key={p.id} className="border-b border-sand-100 align-middle">
                  <td className="px-5 py-3">
                    <Link href={`/app/eiendommer/${p.id}`} className="font-medium hover:underline">{p.name}</Link>
                    <p className="text-xs text-muted">
                      {[p.municipality, COUNTRY_NAME[p.country]].filter(Boolean).join(", ")}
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
                          placeholder="f.eks. 5501"
                          aria-label={`Kommunenummer for ${p.name}`}
                          disabled={pending}
                          onBlur={(e) => {
                            const v = e.target.value.trim();
                            if (v === (p.municipalitySuggested ? "" : p.municipalityCode ?? "")) return;
                            const name = props.registry.find((m) => m.code === v)?.name;
                            save("Kommunenummer", () => updatePropertyAction(p.id, { municipalityCode: v, ...(name ? { municipality: name } : {}) }));
                          }}
                          className={`${input} w-28`}
                        />
                        {p.municipalitySuggested && (
                          <button
                            type="button"
                            className="mt-1 block cursor-pointer text-xs text-fjord-600 hover:underline"
                            onClick={() => save("Kommunenummer", () => updatePropertyAction(p.id, { municipalityCode: p.municipalityCode ?? "", municipality: p.municipality ?? undefined }))}
                          >
                            Foreslått ut fra sted. Bekreft
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="text-xs text-muted">Bare Norge</span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <input
                      key={`${p.id}-${p.registrationNumber}`}
                      defaultValue={p.registrationNumber}
                      maxLength={60}
                      placeholder="Ikke lagt inn"
                      aria-label={`Registreringsnummer for ${p.name}`}
                      disabled={pending}
                      onBlur={(e) => {
                        const v = e.target.value.trim();
                        if (v !== p.registrationNumber) save("Registreringsnummer", () => updatePropertyAction(p.id, { registrationNumber: v }));
                      }}
                      className={`${input} w-44`}
                    />
                  </td>
                  <td className="px-3 py-3">
                    {!p.levy ? (
                      <span className="text-xs text-muted">Ingen</span>
                    ) : p.levy.state === "pending" ? (
                      <>
                        <Badge tone="neutral">{p.levy.status === "approved" ? "Godkjent, ikke startet" : LEVY_STATUS_LABEL[p.levy.status ?? "applied"]}</Badge>
                        <p className="mt-1 text-xs text-muted">Beregnes ikke</p>
                      </>
                    ) : (
                      <>
                        <Badge tone={p.levy.state === "active" ? "amber" : "blue"}>
                          {p.levy.rate} {p.levy.state === "active" ? "nå" : `fra ${formatIsoDate(p.levy.from!)}`}
                        </Badge>
                        <p className="mt-1 text-xs text-muted">
                          {p.levy.custom ? "Egen regel" : p.levy.startConfirmed ? p.levy.name : "Startdato ubekreftet"}
                        </p>
                      </>
                    )}
                  </td>
                  <td className="px-3 py-3 tabular-nums">
                    {p.day.nights} netter
                    {p.day.limit > 0 && (
                      <>
                        <Progress value={Math.min(100, p.day.pct)} className="mt-1 w-28" color={p.day.level === "reached" ? "bg-rose-500" : p.day.level === "near" ? "bg-sol-400" : "bg-fjord-500"} />
                        <p className="mt-0.5 text-xs text-muted">{p.day.level === "reached" ? "Grensen er nådd" : `${p.day.remaining} igjen`}</p>
                      </>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <select
                      value={p.day.limit}
                      disabled={pending}
                      onChange={(e) => save("Dagsgrense", () => saveDayLimitAction(p.id, Number(e.target.value)))}
                      className="h-8 cursor-pointer rounded-lg bg-white px-2 text-sm ring-1 ring-sand-300 outline-none"
                      aria-label={`Dagsgrense for ${p.name}`}
                    >
                      <option value={0}>Ingen</option>
                      {DK_DAY_LIMITS.map((n) => (
                        <option key={n} value={n}>{n} dager</option>
                      ))}
                      {p.day.limit > 0 && !(DK_DAY_LIMITS as readonly number[]).includes(p.day.limit) && <option value={p.day.limit}>{p.day.limit} dager</option>}
                    </select>
                  </td>
                </tr>
              ))}
              {props.rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-muted">Ingen eiendommer ennå.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="px-5 py-3 text-xs text-muted">Dagstelleren viser bare tallet. Kalenderen stenges ikke automatisk når grensen er nådd.</p>
      </Card>

      <div className="mb-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader title="Kommuner med besøksbidrag" subtitle="3 % av prisen uten mva, opphold under 30 døgn" icon={<Landmark className="h-4 w-4 text-fjord-500" />} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-y border-sand-200 text-left text-xs text-muted">
                  <th className="px-5 py-2 font-medium">Kommune</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Gjelder fra</th>
                  <th className="px-3 py-2 font-medium">Sist kontrollert</th>
                  <th className="px-5 py-2 font-medium">Kilde</th>
                </tr>
              </thead>
              <tbody>
                {props.registry.map((m) => {
                  const overridden = props.customRules.some((c) => !c.propertyIds.length && c.municipalityCode === m.code);
                  return (
                    <tr key={m.code} className="border-b border-sand-100 align-top">
                      <td className="px-5 py-2.5">
                        <span className="font-medium">{m.name}</span> <span className="text-xs text-muted">{m.code}</span>
                        {m.note && <p className="text-xs text-muted">{m.note}</p>}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge tone={m.status === "in_force" ? "green" : m.status === "approved" ? (m.validFrom ? "amber" : "neutral") : "neutral"}>
                          {m.status === "approved" && !m.validFrom ? "Godkjent, ikke startet" : LEVY_STATUS_LABEL[m.status]}
                        </Badge>
                        {overridden && <p className="mt-1 text-xs text-muted">Egen regel brukes</p>}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">
                        {m.validFrom ? formatIsoDate(m.validFrom) : "–"}
                        {m.validFrom && !m.startConfirmed && <p className="text-xs text-muted">ubekreftet</p>}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums text-muted">{formatIsoDate(m.checkedAt)}</td>
                      <td className="px-5 py-2.5">
                        <a href={m.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-fjord-600 hover:underline">
                          Kilde <ExternalLink className="h-3 w-3" />
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="px-5 py-3 text-xs text-muted">
            Bare kommuner med godkjent plan og kjent startdato beregnes. Startdatoen følger kommunens forskrift: er den en annen enn det som står her, legg inn en egen regel med samme kommunenummer.{" "}
            {LEVY_SOURCES.map((s, i) => (
              <span key={s.url}>
                {i > 0 && " · "}
                <a href={s.url} target="_blank" rel="noreferrer" className="text-fjord-600 hover:underline">{s.label}</a>
              </span>
            ))}
          </p>
        </Card>

        <Card className="h-fit">
          <CardHeader title="Hvem krever inn betalingen?" subtitle="Avgjør hvem som betaler besøksbidraget" />
          <ul className="divide-y divide-sand-100 border-t border-sand-200">
            {CHANNELS.map((c) => {
              const on = props.channelCollects[c] ?? DEFAULT_CHANNEL_COLLECTS[c];
              return (
                <li key={c} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                  <span>
                    {CHANNEL_LABEL[c]}
                    <span className="block text-xs text-muted">{on ? "Kanalen tar betalingen fra gjesten" : "Gjesten betaler til deg"}</span>
                  </span>
                  <Toggle on={on} label={`${CHANNEL_LABEL[c]} krever inn betalingen`} onChange={(v) => save("Kanalvalget", () => saveChannelCollectsAction({ ...props.channelCollects, [c]: v }))} />
                </li>
              );
            })}
          </ul>
          <p className="px-5 py-3 text-xs text-muted">
            {props.orgVatRegistered
              ? "Organisasjonen er mva-registrert. Da betaler dere inn selv for egne eiendommer, uansett kanal. Valget gjelder eiendommer der en eier som ikke er mva-registrert er selger."
              : "Selgere som ikke er mva-registrert: kanalen er ansvarlig overfor kommunen når den krever inn betalingen. Ellers betaler du inn selv."}{" "}
            Direktebookinger betaler du alltid inn selv.
          </p>
        </Card>
      </div>

      <CustomRules rules={props.customRules} rows={props.rows} currency={props.currency} pending={pending} save={save} />

      <Card className="flex items-start gap-3 p-5 text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-fjord-500" />
        <div className="space-y-1.5 text-muted">
          <p>
            <b className="text-ink">Norge:</b> Besøksbidrag gjelder bare i kommuner som har fått planen godkjent og har vedtatt lokal forskrift, tidligst fra 1. januar 2027.
          </p>
          {danish && (
            <p>
              <b className="text-ink">Danmark:</b> Helårsboliger kan leies ut 70 dager i året når utleien går via en plattform eller et byrå som innberetter til Skat. Kommunen kan heve grensen til 100 dager. Uten innberetning er grensen 30 dager. Sommerhus har egne regler.{" "}
              <a href="https://skat.dk/borger/bolig-og-ejendomme/udlejning-af-bolig" target="_blank" rel="noreferrer" className="text-fjord-600 hover:underline">Regler og bundfradrag hos skat.dk</a>
            </p>
          )}
          {hasEu && (
            <p>
              <b className="text-ink">Registreringsnummer:</b> EU-reglene om korttidsutleie gjelder fra 20. mai 2026 og krever registreringsnummer der landet har en registreringsordning. Sjekk med kommunen eller myndighetene om det gjelder deg.{" "}
              <a href="https://eur-lex.europa.eu/eli/reg/2024/1028" target="_blank" rel="noreferrer" className="text-fjord-600 hover:underline">Forordning (EU) 2024/1028</a>
            </p>
          )}
          <p className="text-xs">Dette er en oversikt og ikke juridisk råd. Sjekk alltid med kommunen.</p>
        </div>
      </Card>
    </div>
  );
}

const KIND_LABEL: Record<LevyKind, string> = { percent: "Prosent av prisen uten mva", per_night: "Fast beløp per natt", per_guest_night: "Fast beløp per gjest per natt" };

function CustomRules({ rules, rows, currency, pending, save }: { rules: CustomLevyRule[]; rows: RulesPropertyRow[]; currency: Currency; pending: boolean; save: (label: string, fn: () => Promise<{ ok: boolean; error?: string }>) => void }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", municipalityCode: "", propertyId: "", kind: "percent" as LevyKind, value: "", validFrom: "", validTo: "", maxNights: "" });
  const set = (patch: Partial<typeof f>) => setF({ ...f, ...patch });
  const scope = (r: CustomLevyRule) =>
    r.propertyIds.length ? r.propertyIds.map((id) => rows.find((p) => p.id === id)?.name ?? "Ukjent eiendom").join(", ") : `Kommunenr. ${r.municipalityCode}`;
  const label = "block text-xs text-muted";

  return (
    <Card className="mb-6">
      <CardHeader
        title="Egne lokale avgifter"
        subtitle="For kommuner eller land som ikke står i listen, eller for å rette startdato"
        action={
          !open ? (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Legg til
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
                  {rateLabel({ kind: r.kind, value: r.kind === "percent" ? r.value / 100 : r.value })}
                  {r.kind !== "percent" && ` (${currency})`} · {scope(r)} · fra {formatIsoDate(r.validFrom)}
                  {r.validTo && ` til ${formatIsoDate(r.validTo)}`}
                  {r.maxNights && ` · opphold under ${r.maxNights} netter`}
                </p>
              </div>
              <Button size="sm" variant="ghost" disabled={pending} aria-label={`Slett ${r.name}`} onClick={() => save("Slettingen", () => deleteCustomRuleAction(r.id))}>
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
            save("Avgiften", async () => {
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
            Navn
            <input required value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="f.eks. Besøksbidrag Lofoten" className={`${input} mt-1 w-full text-ink`} />
          </label>
          <label className={label}>
            Gjelder
            <select value={f.propertyId} onChange={(e) => set({ propertyId: e.target.value })} className={`${input} mt-1 w-full text-ink`}>
              <option value="">Alle eiendommer i en kommune</option>
              {rows.map((p) => (
                <option key={p.id} value={p.id}>Bare {p.name}</option>
              ))}
            </select>
          </label>
          {!f.propertyId && (
            <label className={label}>
              Kommunenummer
              <input required value={f.municipalityCode} onChange={(e) => set({ municipalityCode: e.target.value })} placeholder="f.eks. 1860" className={`${input} mt-1 w-full text-ink`} />
            </label>
          )}
          <label className={label}>
            Type
            <select value={f.kind} onChange={(e) => set({ kind: e.target.value as LevyKind })} className={`${input} mt-1 w-full text-ink`}>
              {(Object.keys(KIND_LABEL) as LevyKind[]).map((k) => (
                <option key={k} value={k}>{KIND_LABEL[k]}</option>
              ))}
            </select>
          </label>
          <label className={label}>
            {f.kind === "percent" ? "Sats (%)" : `Beløp (${currency})`}
            <input required inputMode="decimal" value={f.value} onChange={(e) => set({ value: e.target.value })} className={`${input} mt-1 w-full text-ink`} />
          </label>
          <label className={label}>
            Gjelder fra
            <input required type="date" value={f.validFrom} onChange={(e) => set({ validFrom: e.target.value })} className={`${input} mt-1 w-full text-ink`} />
          </label>
          <label className={label}>
            Gjelder til (valgfritt)
            <input type="date" value={f.validTo} onChange={(e) => set({ validTo: e.target.value })} className={`${input} mt-1 w-full text-ink`} />
          </label>
          <label className={label}>
            Bare opphold kortere enn (netter, valgfritt)
            <input inputMode="numeric" value={f.maxNights} onChange={(e) => set({ maxNights: e.target.value })} placeholder="f.eks. 30" className={`${input} mt-1 w-full text-ink`} />
          </label>
          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
            <Button type="submit" variant="primary" disabled={pending}>Lagre avgift</Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Avbryt</Button>
          </div>
        </form>
      )}
      <p className="border-t border-sand-200 px-5 py-3 text-xs text-muted">
        En egen regel med samme kommunenummer som en kommune i listen erstatter listen for den kommunen. Egne avgifter tas med i månedsrapporten. De legges ikke automatisk på prisen gjesten betaler.
      </p>
    </Card>
  );
}
