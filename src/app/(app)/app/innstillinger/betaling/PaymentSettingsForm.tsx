"use client";
import { useRouter } from "next/navigation";
import { features } from "@/lib/features";
import { useState } from "react";
import { CheckCircle2, CreditCard, Landmark, Receipt } from "lucide-react";
import { Btn, Field, Panel, Pill, inputClass } from "@/components/payments/ui";
import { VippsMark } from "@/components/payments/marks";
import { MOBILE_PAYMENTS_ENABLED } from "@/lib/payments/flags";
import type { PaymentAccount, TaxSettings } from "@/lib/payments/types";

type Env = { demo: boolean; stripe: boolean; stripeTest: boolean; vipps: boolean; vippsEnv: string };

export function PaymentSettingsForm({
  account,
  tax,
  municipalities,
  env,
}: {
  account: PaymentAccount;
  tax: TaxSettings;
  municipalities: { code: string; name: string; from: string }[];
  env: Env;
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    legalName: account.legalName,
    orgNumber: account.orgNumber ?? "",
    address: account.address ?? "",
    email: account.email ?? "",
    bankAccount: account.bankAccount ?? "",
    vippsMsn: account.vippsMsn ?? "",
    country: tax.country,
    vatRegistered: tax.vatRegistered,
    pricesIncludeVat: tax.pricesIncludeVat,
    municipalityCode: tax.municipalityCode ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [connecting, setConnecting] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/billing/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    setSaving(false);
    setMsg(res.ok ? { ok: true, text: "Lagret" } : { ok: false, text: data.error ?? "Kunne ikke lagre" });
    if (res.ok) router.refresh();
  }

  async function connectStripe(action: "onboard" | "dashboard") {
    setConnecting(true);
    const res = await fetch("/api/billing/connect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (res.ok) window.location.href = data.url;
    else {
      setMsg({ ok: false, text: data.error ?? "Feil" });
      setConnecting(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-6">
      {env.demo && (
        <div className="rounded-2xl border border-sol-200 bg-sol-50 p-4 text-sm text-sol-600">
          Demomodus. Legg inn STRIPE_SECRET_KEY (testnøkkel) i .env.local for ekte testbetalinger.
        </div>
      )}

      {MOBILE_PAYMENTS_ENABLED && (
      <Panel className="p-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-semibold"><VippsMark /> Vipps MobilePay</h2>
          {account.vippsMsn ? <Pill tone="green">Salgsenhet {account.vippsMsn}</Pill> : <Pill>Ikke koblet til</Pill>}
        </div>
        <p className="mt-2 text-sm text-muted">
          Gjester i Norge, Danmark og Finland betaler i appen de allerede bruker. Bestill Vipps MobilePay for nettbetaling, og lim inn
          salgsenhetsnummeret (MSN) her. Fjordly kobler seg til med partnernøkler, så du trenger ikke dele egne API-nøkler.
        </p>
        <div className="mt-4 max-w-xs">
          <Field label="Salgsenhetsnummer (MSN)">
            <input className={inputClass} value={form.vippsMsn} onChange={set("vippsMsn")} inputMode="numeric" placeholder="123456" />
          </Field>
        </div>
        {!env.vipps && !env.demo && <p className="mt-2 text-xs text-rose-600">Vipps-nøkler mangler på serveren.</p>}
        {env.vipps && <p className="mt-2 text-xs text-muted">Miljø: {env.vippsEnv === "production" ? "produksjon" : "test"}</p>}
      </Panel>
      )}

      <Panel className="p-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-semibold"><CreditCard className="h-5 w-5 text-fjord-500" /> Kort, Apple Pay og Google Pay (Stripe)</h2>
          {account.stripeChargesEnabled ? (
            <Pill tone="green"><CheckCircle2 className="h-3 w-3" /> Aktiv</Pill>
          ) : account.stripeAccountId ? (
            <Pill tone="amber">Venter på Stripe</Pill>
          ) : (
            <Pill>Ikke koblet til</Pill>
          )}
        </div>
        <p className="mt-2 text-sm text-muted">
          Pengene utbetales direkte til din bankkonto fra Stripe. Oppsettet tar et par minutter, og Stripe ber om ID og kontonummer.
          {env.stripeTest && " Testmodus er på."}
        </p>
        <div className="mt-4 flex gap-2">
          <Btn type="button" variant={account.stripeChargesEnabled ? "secondary" : "primary"} disabled={connecting} onClick={() => connectStripe("onboard")}>
            {account.stripeAccountId ? (account.stripeChargesEnabled ? "Oppdater opplysninger" : "Fortsett oppsett") : "Koble til Stripe"}
          </Btn>
          {account.stripeChargesEnabled && (
            <Btn type="button" disabled={connecting} onClick={() => connectStripe("dashboard")}>Utbetalinger</Btn>
          )}
        </div>
      </Panel>

      <Panel className="p-6">
        <h2 className="flex items-center gap-2 font-semibold"><Receipt className="h-5 w-5 text-fjord-500" /> Mva og besøksbidrag</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Land">
            <select className={inputClass} value={form.country} onChange={set("country")}>
              <option value="NO">Norge (MVA 12 % på overnatting)</option>
              <option value="SE">Sverige (moms 12 %)</option>
              <option value="DK">Danmark (moms 25 %)</option>
              <option value="FI">Finland (ALV 13,5 %)</option>
            </select>
          </Field>
          <Field label="Kommune med besøksbidrag" hint="3 % av overnattingsprisen ekskl. mva, for opphold under 30 netter.">
            <select className={inputClass} value={form.municipalityCode} onChange={set("municipalityCode")} disabled={form.country !== "NO"}>
              <option value="">Ingen</option>
              {municipalities.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.name} (fra {new Date(m.from).toLocaleDateString("nb-NO")})
                </option>
              ))}
            </select>
          </Field>
          <label className="flex items-start gap-3 text-sm sm:col-span-2">
            <input type="checkbox" checked={form.vatRegistered} onChange={set("vatRegistered")} className="mt-1 h-4 w-4 accent-fjord-600" />
            <span>
              <span className="font-medium">Registrert i Merverdiavgiftsregisteret</span>
              <span className="block text-muted">Påkrevd når omsetningen passerer 50 000 kr på 12 måneder. Da legges det mva på overnatting, rengjøring og besøksbidrag.</span>
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm sm:col-span-2">
            <input type="checkbox" checked={form.pricesIncludeVat} onChange={set("pricesIncludeVat")} className="mt-1 h-4 w-4 accent-fjord-600" />
            <span>
              <span className="font-medium">Prisene mine er inkludert mva</span>
              <span className="block text-muted">Vanlig for priser til privatpersoner. Besøksbidraget kommer alltid i tillegg.</span>
            </span>
          </label>
        </div>
      </Panel>

      <Panel className="p-6">
        <h2 className="flex items-center gap-2 font-semibold"><Landmark className="h-5 w-5 text-fjord-500" /> Fakturaopplysninger</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Navn på faktura"><input className={inputClass} value={form.legalName} onChange={set("legalName")} /></Field>
          <Field label="Org.nr."><input className={inputClass} value={form.orgNumber} onChange={set("orgNumber")} placeholder="123 456 789" /></Field>
          <Field label="Adresse"><input className={inputClass} value={form.address} onChange={set("address")} /></Field>
          <Field label="E-post"><input type="email" className={inputClass} value={form.email} onChange={set("email")} /></Field>
          <Field label="Kontonummer" hint="Vises på fakturaer som betales til konto."><input className={inputClass} value={form.bankAccount} onChange={set("bankAccount")} /></Field>
        </div>
      </Panel>

      <div className="flex items-center justify-end gap-3">
        {msg && <span className={msg.ok ? "text-sm text-emerald-700" : "text-sm text-rose-700"}>{msg.text}</span>}
        <Btn type="submit" variant="primary" disabled={saving}>{saving ? "Lagrer…" : "Lagre"}</Btn>
      </div>
    </form>
  );
}
