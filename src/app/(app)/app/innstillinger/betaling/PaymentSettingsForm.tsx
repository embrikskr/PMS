"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, CreditCard, Landmark, Receipt } from "lucide-react";
import { Btn, Field, Panel, Pill, inputClass } from "@/components/payments/ui";
import { useAppT } from "@/components/app/AppI18n";
import { isoDate, minorMoney } from "@/components/payments/format";
import { VippsMark } from "@/components/payments/marks";
import { paymentsText } from "@/i18n/messages/app/payments";
import { useData } from "@/lib/app/store";
import { NO_VAT_REGISTRATION_THRESHOLD_MINOR } from "@/lib/billing/tax";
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
  const { locale } = useAppT();
  const t = paymentsText[locale].settings;
  // PUT /api/billing/settings og Stripe-tilkoblingen er bare for eier og admin: andre ser skjemaet skrivebeskyttet.
  const { user } = useData();
  const canEdit = user.role === "owner" || user.role === "admin";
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
    if (!canEdit) return;
    setSaving(true);
    const res = await fetch("/api/billing/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => null);
    setSaving(false);
    setMsg(res.ok ? { ok: true, text: t.saved } : { ok: false, text: (locale === "nb" && data?.error) || t.errSave });
    if (res.ok) router.refresh();
  }

  async function connectStripe(action: "onboard" | "dashboard") {
    setConnecting(true);
    const res = await fetch("/api/billing/connect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.url) window.location.href = data.url;
    else {
      setMsg({ ok: false, text: (locale === "nb" && data?.error) || t.errConnect });
      setConnecting(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-6">
      {env.demo && (
        <div className="rounded-2xl border border-sol-200 bg-sol-50 p-4 text-sm text-sol-600">
          {t.demoBanner}
        </div>
      )}
      {!canEdit && (
        <div className="rounded-2xl border border-sand-200 bg-sand-50 p-4 text-sm text-ink" role="status">
          {t.readOnly}
        </div>
      )}
      {/* fieldset disabled gjør alle felt og knapper skrivebeskyttet for roller som ikke kan lagre. */}
      <fieldset disabled={!canEdit} className="m-0 min-w-0 space-y-6 border-0 p-0">

      {/* Skjult til mobilbetaling tilbys (flags.ts): teksten oversettes når den slås på. */}
      {MOBILE_PAYMENTS_ENABLED && (
      <Panel className="p-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-semibold"><VippsMark /> Vipps MobilePay</h2>
          {account.vippsMsn ? <Pill tone="green">Salgsenhet {account.vippsMsn}</Pill> : <Pill>Ikke koblet til</Pill>}
        </div>
        <p className="mt-2 text-sm text-muted">
          Gjester i Norge, Danmark og Finland betaler i appen de allerede bruker. Bestill Vipps MobilePay for nettbetaling, og lim inn
          salgsenhetsnummeret (MSN) her. Northyhost kobler seg til med partnernøkler, så du trenger ikke dele egne API-nøkler.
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
          <h2 className="flex items-center gap-2 font-semibold"><CreditCard className="h-5 w-5 text-fjord-500" /> {t.cardTitle}</h2>
          {account.stripeChargesEnabled ? (
            <Pill tone="green"><CheckCircle2 className="h-3 w-3" /> {t.active}</Pill>
          ) : account.stripeAccountId ? (
            <Pill tone="amber">{t.waitingStripe}</Pill>
          ) : (
            <Pill>{t.notConnected}</Pill>
          )}
        </div>
        <p className="mt-2 text-sm text-muted">
          {t.cardText}
          {env.stripeTest && t.testMode}
        </p>
        <div className="mt-4 flex gap-2">
          <Btn type="button" variant={account.stripeChargesEnabled ? "secondary" : "primary"} disabled={connecting} onClick={() => connectStripe("onboard")}>
            {account.stripeAccountId ? (account.stripeChargesEnabled ? t.updateDetails : t.continueSetup) : t.connect}
          </Btn>
          {account.stripeChargesEnabled && (
            <Btn type="button" disabled={connecting} onClick={() => connectStripe("dashboard")}>{t.payouts}</Btn>
          )}
        </div>
      </Panel>

      <Panel className="p-6">
        <h2 className="flex items-center gap-2 font-semibold"><Receipt className="h-5 w-5 text-fjord-500" /> {t.taxTitle}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label={t.country}>
            <select className={inputClass} value={form.country} onChange={set("country")}>
              <option value="NO">{t.countries.NO}</option>
              <option value="SE">{t.countries.SE}</option>
              <option value="DK">{t.countries.DK}</option>
              <option value="FI">{t.countries.FI}</option>
            </select>
          </Field>
          <Field label={t.municipality} hint={t.municipalityHint}>
            <select className={inputClass} value={form.municipalityCode} onChange={set("municipalityCode")} disabled={form.country !== "NO"}>
              <option value="">{t.none}</option>
              {municipalities.map((m) => (
                <option key={m.code} value={m.code}>
                  {t.municipalityFrom(m.name, isoDate(m.from, locale, {}))}
                </option>
              ))}
            </select>
          </Field>
          <label className="flex items-start gap-3 text-sm sm:col-span-2">
            <input type="checkbox" checked={form.vatRegistered} onChange={set("vatRegistered")} className="mt-1 h-4 w-4 accent-fjord-600" />
            <span>
              <span className="font-medium">{t.vatRegistered}</span>
              <span className="block text-muted">{t.vatRegisteredHint(minorMoney(NO_VAT_REGISTRATION_THRESHOLD_MINOR, "NOK", locale))}</span>
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm sm:col-span-2">
            <input type="checkbox" checked={form.pricesIncludeVat} onChange={set("pricesIncludeVat")} className="mt-1 h-4 w-4 accent-fjord-600" />
            <span>
              <span className="font-medium">{t.pricesIncludeVat}</span>
              <span className="block text-muted">{t.pricesIncludeVatHint}</span>
            </span>
          </label>
        </div>
      </Panel>

      <Panel className="p-6">
        <h2 className="flex items-center gap-2 font-semibold"><Landmark className="h-5 w-5 text-fjord-500" /> {t.invoiceTitle}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label={t.legalName}><input className={inputClass} value={form.legalName} onChange={set("legalName")} /></Field>
          <Field label={t.orgNumber}><input className={inputClass} value={form.orgNumber} onChange={set("orgNumber")} placeholder="123 456 789" /></Field>
          <Field label={t.address}><input className={inputClass} value={form.address} onChange={set("address")} /></Field>
          <Field label={t.email}><input type="email" className={inputClass} value={form.email} onChange={set("email")} /></Field>
          <Field label={t.bankAccount} hint={t.bankAccountHint}><input className={inputClass} value={form.bankAccount} onChange={set("bankAccount")} /></Field>
        </div>
      </Panel>

      <div className="flex items-center justify-end gap-3">
        {msg && <span className={msg.ok ? "text-sm text-emerald-700" : "text-sm text-rose-700"}>{msg.text}</span>}
        <Btn type="submit" variant="primary" disabled={saving}>{saving ? t.saving : t.save}</Btn>
      </div>
      </fieldset>
    </form>
  );
}
