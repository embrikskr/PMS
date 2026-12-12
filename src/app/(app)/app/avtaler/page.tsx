"use client";
import { useCallback, useEffect, useState } from "react";
import { Ban, FilePen, ShieldCheck, Wallet } from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader, Tabs } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { currencyUnit, isoDate, minorMoney } from "@/components/payments/format";
import type { Locale } from "@/i18n/config";
import { agreementsText, type AgreementsText } from "@/i18n/messages/app/agreements";
import { paymentsText } from "@/i18n/messages/app/payments";
import { getCurrency } from "@/lib/app/format";
import type { Currency } from "@/lib/billing/money";
import { useData } from "@/lib/app/store";
import { CANCELLATION_POLICIES, describePolicy, isPolicyId, type CancellationPolicyId } from "@/lib/payments/policies";
import type { DamageProtectionMode, DamageProtectionSetting, DepositHoldStatus } from "@/lib/payments/types";

type Hold = {
  id: string;
  status: DepositHoldStatus;
  currency: Currency;
  amount: number;
  capturedAmount: number;
  captureReason: string | null;
  guestName: string;
  propertyName: string;
  checkIn: string;
  checkOut: string;
  holdOn: string;
  releaseOn: string;
  lastError: string | null;
};

type Terms = {
  cancellation: { defaultId: CancellationPolicyId; overrides: Record<string, CancellationPolicyId> };
  protection: { default: DamageProtectionSetting | null; overrides: Record<string, DamageProtectionSetting> };
  policies: { id: CancellationPolicyId; name: string; lines: string[] }[];
  pricesIncludeVat: boolean;
  stripeReady: boolean;
};

const HOLD_TONE: Record<DepositHoldStatus, "neutral" | "blue" | "green" | "red" | "amber"> = {
  scheduled: "neutral",
  held: "blue",
  released: "green",
  captured: "red",
  failed: "amber",
  cancelled: "neutral",
};

type Note = { ok: boolean; text: string };
/** Valutaenheten ved beløpsfelt («kr» / «€») og ordet skjermlesere får. */
function useUnit(t: AgreementsText) {
  const unit = currencyUnit(getCurrency());
  return { unit, word: unit === "€" ? t.currencyWord.eur : t.currencyWord.kr };
}
const field = "h-9 rounded-lg bg-white px-2 text-sm ring-1 ring-sand-300 outline-none";

/** Feil fra serveren er på norsk: på andre språk vises den generelle feilteksten. */
async function call<T>(locale: Locale, url: string, init?: RequestInit): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const res = await fetch(url, { ...init, headers: { "content-type": "application/json" } }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) return { ok: false, error: (locale === "nb" && data?.error) || agreementsText[locale].error };
  return { ok: true, data: data as T };
}

export default function AgreementsPage() {
  const { properties } = useData();
  const { locale } = useAppT();
  const t = agreementsText[locale];
  const [tab, setTab] = useState<"deposit" | "cancel" | "contract">("deposit");
  const [terms, setTerms] = useState<Terms | null>(null);
  const [holds, setHolds] = useState<Hold[] | null>(null);
  const [demo, setDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHolds = useCallback(async () => {
    const r = await call<{ holds: Hold[]; demo: boolean }>(locale, "/api/payments/deposits");
    if (r.ok) {
      setHolds(r.data.holds);
      setDemo(r.data.demo);
    } else setError(r.error);
  }, [locale]);

  useEffect(() => {
    void call<Terms>(locale, "/api/payments/terms").then((r) => (r.ok ? setTerms(r.data) : setError(r.error)));
    void loadHolds();
  }, [loadHolds, locale]);

  async function saveTerms(body: unknown): Promise<string | null> {
    const r = await call<Terms>(locale, "/api/payments/terms", { method: "PUT", body: JSON.stringify(body) });
    if (!r.ok) return r.error;
    setTerms(r.data);
    return null;
  }

  return (
    <div>
      <PageHeader title={t.title} translated />
      <Tabs
        className="mb-5"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "deposit", label: <><Wallet className="h-3.5 w-3.5" />{t.tabs.deposit}</> },
          { id: "cancel", label: <><Ban className="h-3.5 w-3.5" />{t.tabs.cancel}</> },
          { id: "contract", label: <><FilePen className="h-3.5 w-3.5" />{t.tabs.contract}</> },
        ]}
      />
      {error && <p className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

      {tab === "deposit" && (
        <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
          <Card>
            <CardHeader title={t.holds.title} />
            {demo && <p className="mx-5 mb-3 rounded-xl bg-sol-50 px-3 py-2 text-xs text-sol-600">{t.holds.demo}</p>}
            <ul className="divide-y divide-sand-100 border-t border-sand-200">
              {(holds ?? []).map((h) => (
                <HoldRow key={h.id} hold={h} onChanged={loadHolds} />
              ))}
              {holds !== null && holds.length === 0 && (
                <li className="px-5 py-10 text-center text-sm text-muted">
                  {t.holds.empty}
                </li>
              )}
              {holds === null && !error && <li className="px-5 py-10 text-center text-sm text-muted">{t.loading}</li>}
            </ul>
          </Card>

          <Card className="h-fit">
            <CardHeader title={t.protection.title} icon={<ShieldCheck className="h-4 w-4 text-fjord-500" />} />
            {terms ? (
              <div className="space-y-4 px-5 pb-5 text-sm">
                <div>
                  <p className="mb-2 font-medium">{t.defaultAll}</p>
                  <ProtectionEditor value={terms.protection.default} allowInherit={false} onSave={(setting) => saveTerms({ protection: { propertyId: null, setting } })} />
                </div>
                {properties.length > 0 && (
                  <div className="border-t border-sand-200 pt-4">
                    <p className="mb-2 font-medium">{t.perProperty}</p>
                    <ul className="space-y-3">
                      {properties.map((p) => (
                        <li key={p.id}>
                          <p className="mb-1 truncate text-xs text-muted">{p.nickname || p.name}</p>
                          <ProtectionEditor value={terms.protection.overrides[p.id] ?? null} allowInherit onSave={(setting) => saveTerms({ protection: { propertyId: p.id, setting } })} />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="space-y-1.5 border-t border-sand-200 pt-3 text-xs text-muted">
                  <p><b>{t.protection.feeLabel}</b> {t.protection.feeText}</p>
                  <p>
                    <b>{t.protection.depositLabel}</b> {t.protection.depositText}
                  </p>
                  <p>{t.protection.amountsVat(terms.pricesIncludeVat)}</p>
                  {!terms.stripeReady && !demo && <p className="text-sol-600">{t.protection.stripeMissing}</p>}
                </div>
              </div>
            ) : (
              <p className="px-5 pb-5 text-sm text-muted">{error ? "" : t.loading}</p>
            )}
          </Card>
        </div>
      )}

      {tab === "cancel" && (
        <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
          <Card>
            <CardHeader title={t.cancellation.title} />
            {terms ? (
              <div className="space-y-5 px-5 pb-5 text-sm">
                <div>
                  <p className="mb-2 font-medium">{t.defaultAll}</p>
                  <PolicySelect policies={terms.policies} value={terms.cancellation.defaultId} allowInherit={false} onSave={(policyId) => saveTerms({ cancellation: { propertyId: null, policyId } })} />
                </div>
                {properties.length > 0 && (
                  <div className="border-t border-sand-200 pt-4">
                    <p className="mb-2 font-medium">{t.perProperty}</p>
                    <ul className="divide-y divide-sand-100">
                      {properties.map((p) => (
                        <li key={p.id} className="flex flex-wrap items-center gap-3 py-2">
                          <span className="min-w-0 flex-1 truncate">{p.nickname || p.name}</span>
                          <PolicySelect policies={terms.policies} value={terms.cancellation.overrides[p.id] ?? null} allowInherit onSave={(policyId) => saveTerms({ cancellation: { propertyId: p.id, policyId } })} compact />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="px-5 pb-5 text-sm text-muted">{error ? "" : t.loading}</p>
            )}
          </Card>
          <Card className="h-fit p-5 text-xs text-muted">
            <p className="text-sm font-semibold text-ink">{t.cancellation.howTitle}</p>
            <ul className="mt-2 space-y-1.5">
              {t.cancellation.how.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {tab === "contract" && (
        <Card className="max-w-xl p-6">
          <div className="flex items-center gap-2">
            <p className="font-semibold">{t.contract.title}</p>
            <Badge tone="neutral">{t.contract.comingSoon}</Badge>
          </div>
          <p className="mt-2 text-sm text-muted">{t.contract.text}</p>
        </Card>
      )}
    </div>
  );
}

function PolicySelect({
  policies,
  value,
  allowInherit,
  onSave,
  compact,
}: {
  policies: Terms["policies"];
  value: CancellationPolicyId | null;
  allowInherit: boolean;
  onSave: (id: CancellationPolicyId | null) => Promise<string | null>;
  compact?: boolean;
}) {
  const { locale } = useAppT();
  const t = agreementsText[locale];
  const names = paymentsText[locale].policyNames;
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const current = policies.find((p) => p.id === value);
  // Navn og linjer kommer på norsk fra serveren: kjente regler vises på dashbordspråket.
  const currentLines = current ? (isPolicyId(current.id) ? describePolicy(CANCELLATION_POLICIES[current.id], locale) : current.lines) : [];
  return (
    <div className={compact ? "flex items-center gap-2" : ""}>
      <select
        className={`${field} ${compact ? "w-44" : "w-full max-w-xs"}`}
        value={value ?? ""}
        disabled={busy}
        aria-label={t.cancellation.aria}
        onChange={async (e) => {
          setBusy(true);
          const err = await onSave((e.target.value || null) as CancellationPolicyId | null);
          setBusy(false);
          setNote(err ? { ok: false, text: err } : { ok: true, text: t.saved });
        }}
      >
        {allowInherit && <option value="">{t.inherit}</option>}
        {policies.map((p) => (
          <option key={p.id} value={p.id}>{isPolicyId(p.id) ? names[p.id] : p.name}</option>
        ))}
      </select>
      {note && <span className={`text-xs ${note.ok ? "text-emerald-700" : "text-rose-700"} ${compact ? "" : "ml-2"}`}>{note.text}</span>}
      {!compact && current && (
        <ul className="mt-2 space-y-0.5 text-xs text-muted">
          {currentLines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ProtectionEditor({
  value,
  allowInherit,
  onSave,
}: {
  value: DamageProtectionSetting | null;
  allowInherit: boolean;
  onSave: (setting: { mode: DamageProtectionMode; feeAmount: number; depositAmount: number; holdDaysBefore: number; releaseDaysAfter: number } | null) => Promise<string | null>;
}) {
  const [mode, setMode] = useState<DamageProtectionMode | "inherit">(value ? value.mode : allowInherit ? "inherit" : "none");
  const [fee, setFee] = useState(value?.feeAmount ? String(value.feeAmount / 100) : "");
  const [deposit, setDeposit] = useState(value?.depositAmount ? String(value.depositAmount / 100) : "");
  const [before, setBefore] = useState(String(value?.holdDaysBefore ?? 2));
  const [after, setAfter] = useState(String(value?.releaseDaysAfter ?? 3));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const { locale } = useAppT();
  const all = agreementsText[locale];
  const t = all.protection;
  const { unit, word } = useUnit(all);
  const kroner = (s: string) => Math.round((Number(s.replace(/\s/g, "").replace(",", ".")) || 0) * 100);

  async function save() {
    setBusy(true);
    const err = await onSave(
      mode === "inherit"
        ? null
        : { mode, feeAmount: mode === "fee" ? kroner(fee) : 0, depositAmount: mode === "deposit" ? kroner(deposit) : 0, holdDaysBefore: Number(before) || 0, releaseDaysAfter: Number(after) || 0 },
    );
    setBusy(false);
    setNote(err ? { ok: false, text: err } : { ok: true, text: all.saved });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <select className={`${field} w-40`} value={mode} aria-label={t.aria} onChange={(e) => { setMode(e.target.value as typeof mode); setNote(null); }}>
          {allowInherit && <option value="inherit">{all.inherit}</option>}
          <option value="none">{t.none}</option>
          <option value="fee">{t.fee}</option>
          <option value="deposit">{t.deposit}</option>
        </select>
        {mode === "fee" && (
          <label className="flex items-center gap-1.5">
            <input inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} className={`${field} w-24 text-right tabular-nums`} aria-label={t.feeAria(word)} />
            <span className="text-xs text-muted">{unit}</span>
          </label>
        )}
        {mode === "deposit" && (
          <label className="flex items-center gap-1.5">
            <input inputMode="decimal" value={deposit} onChange={(e) => setDeposit(e.target.value)} className={`${field} w-24 text-right tabular-nums`} aria-label={t.depositAria(word)} />
            <span className="text-xs text-muted">{unit}</span>
          </label>
        )}
        <Button size="sm" disabled={busy} onClick={save}>{busy ? all.saving : all.save}</Button>
        {note && <span className={`text-xs ${note.ok ? "text-emerald-700" : "text-rose-700"}`}>{note.text}</span>}
      </div>
      {mode === "deposit" && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          {t.reserve}
          <input inputMode="numeric" value={before} onChange={(e) => setBefore(e.target.value)} className={`${field} h-8 w-12 text-center`} aria-label={t.daysBeforeAria} />
          {t.daysBeforeThenRelease}
          <input inputMode="numeric" value={after} onChange={(e) => setAfter(e.target.value)} className={`${field} h-8 w-12 text-center`} aria-label={t.daysAfterAria} />
          {t.daysAfter}
        </div>
      )}
    </div>
  );
}

function HoldRow({ hold, onChanged }: { hold: Hold; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [amount, setAmount] = useState(String(hold.amount / 100));
  const [reason, setReason] = useState("");
  const { locale } = useAppT();
  const all = agreementsText[locale];
  const t = all.holds;
  const money = (v: number) => minorMoney(v, hold.currency, locale);
  const day = (iso: string) => isoDate(iso, locale);
  const unit = currencyUnit(hold.currency);

  async function act(body: { action: "place" | "release" | "capture"; amount?: number; reason?: string }) {
    setBusy(true);
    setError(null);
    const r = await call(locale, `/api/payments/deposits/${hold.id}`, { method: "POST", body: JSON.stringify(body) });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setCapturing(false);
    await onChanged();
  }

  return (
    <li className="px-5 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{hold.guestName}</p>
          <p className="text-xs text-muted">
            {hold.propertyName} · {day(hold.checkIn)}–{day(hold.checkOut)}
            {hold.status === "scheduled" && ` · ${t.reservesOn(day(hold.holdOn))}`}
            {hold.status === "held" && ` · ${t.releasesOn(day(hold.releaseOn))}`}
          </p>
        </div>
        <span className="w-24 text-right tabular-nums">{money(hold.amount)}</span>
        <Badge tone={HOLD_TONE[hold.status]}>{all.holdStatus[hold.status]}</Badge>
        {(hold.status === "scheduled" || hold.status === "failed") && (
          <>
            <Button size="sm" disabled={busy} onClick={() => act({ action: "place" })}>{hold.status === "failed" ? t.retry : t.reserveNow}</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => act({ action: "release" })}>{t.cancel}</Button>
          </>
        )}
        {hold.status === "held" && (
          <>
            <Button size="sm" disabled={busy} onClick={() => act({ action: "release" })}>{t.release}</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setCapturing((v) => !v)}>{t.capture}</Button>
          </>
        )}
      </div>
      {hold.status === "captured" && (
        <p className="mt-1 text-xs text-muted">{t.captured(money(hold.capturedAmount), hold.captureReason)}</p>
      )}
      {hold.status === "failed" && hold.lastError && <p className="mt-1 text-xs text-sol-600">{hold.lastError}</p>}
      {capturing && hold.status === "held" && (
        <div className="mt-3 flex flex-wrap items-end gap-2 rounded-xl bg-sand-50 p-3 ring-1 ring-sand-200">
          <label className="text-xs text-muted">
            {t.amount(unit)}
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${field} mt-1 block w-28 text-right tabular-nums`} />
          </label>
          <label className="min-w-[200px] flex-1 text-xs text-muted">
            {t.reason}
            <input value={reason} onChange={(e) => setReason(e.target.value)} className={`${field} mt-1 block w-full`} placeholder={t.reasonPlaceholder} />
          </label>
          <Button
            size="sm"
            variant="primary"
            disabled={busy || !reason.trim()}
            onClick={() => act({ action: "capture", amount: Math.round((Number(amount.replace(/\s/g, "").replace(",", ".")) || 0) * 100), reason })}
          >
            {t.captureFromCard}
          </Button>
          <p className="w-full text-xs text-muted">{t.captureNote}</p>
        </div>
      )}
      {error && <p className="mt-2 rounded-lg bg-rose-50 px-2 py-1 text-xs text-rose-700">{error}</p>}
    </li>
  );
}
