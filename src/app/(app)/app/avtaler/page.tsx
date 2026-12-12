"use client";
import { useCallback, useEffect, useState } from "react";
import { Ban, FilePen, ShieldCheck, Wallet } from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader, Tabs } from "@/components/app/ui";
import { formatMoney, type Currency } from "@/lib/billing/money";
import { useData } from "@/lib/app/store";
import type { CancellationPolicyId } from "@/lib/payments/policies";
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

const HOLD: Record<DepositHoldStatus, { label: string; tone: "neutral" | "blue" | "green" | "red" | "amber" }> = {
  scheduled: { label: "Planlagt", tone: "neutral" },
  held: { label: "Reservert på kort", tone: "blue" },
  released: { label: "Frigitt", tone: "green" },
  captured: { label: "Trukket", tone: "red" },
  failed: { label: "Feilet", tone: "amber" },
  cancelled: { label: "Avlyst", tone: "neutral" },
};

const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("nb-NO", { day: "numeric", month: "short" });
const field = "h-9 rounded-lg bg-white px-2 text-sm ring-1 ring-sand-300 outline-none";

async function call<T>(url: string, init?: RequestInit): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const res = await fetch(url, { ...init, headers: { "content-type": "application/json" } }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) return { ok: false, error: data?.error ?? "Noe gikk galt. Prøv igjen." };
  return { ok: true, data: data as T };
}

export default function AgreementsPage() {
  const { properties } = useData();
  const [tab, setTab] = useState<"deposit" | "cancel" | "contract">("deposit");
  const [terms, setTerms] = useState<Terms | null>(null);
  const [holds, setHolds] = useState<Hold[] | null>(null);
  const [demo, setDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHolds = useCallback(async () => {
    const r = await call<{ holds: Hold[]; demo: boolean }>("/api/payments/deposits");
    if (r.ok) {
      setHolds(r.data.holds);
      setDemo(r.data.demo);
    } else setError(r.error);
  }, []);

  useEffect(() => {
    void call<Terms>("/api/payments/terms").then((r) => (r.ok ? setTerms(r.data) : setError(r.error)));
    void loadHolds();
  }, [loadHolds]);

  async function saveTerms(body: unknown): Promise<string | null> {
    const r = await call<Terms>("/api/payments/terms", { method: "PUT", body: JSON.stringify(body) });
    if (!r.ok) return r.error;
    setTerms(r.data);
    return null;
  }

  return (
    <div>
      <PageHeader title="Avtaler og depositum" />
      <Tabs
        className="mb-5"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "deposit", label: <><Wallet className="h-3.5 w-3.5" />Skadedekning</> },
          { id: "cancel", label: <><Ban className="h-3.5 w-3.5" />Avbestilling</> },
          { id: "contract", label: <><FilePen className="h-3.5 w-3.5" />Leieavtaler</> },
        ]}
      />
      {error && <p className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

      {tab === "deposit" && (
        <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
          <Card>
            <CardHeader title="Depositum på bookinger" />
            {demo && <p className="mx-5 mb-3 rounded-xl bg-sol-50 px-3 py-2 text-xs text-sol-600">Demomodus: reservasjoner på kort simuleres. Ingen penger holdes av.</p>}
            <ul className="divide-y divide-sand-100 border-t border-sand-200">
              {(holds ?? []).map((h) => (
                <HoldRow key={h.id} hold={h} onChanged={loadHolds} />
              ))}
              {holds !== null && holds.length === 0 && (
                <li className="px-5 py-10 text-center text-sm text-muted">
                  Ingen depositum ennå. Når en gjest booker en eiendom med depositum på bookingsiden, dukker reservasjonen opp her.
                </li>
              )}
              {holds === null && !error && <li className="px-5 py-10 text-center text-sm text-muted">Henter …</li>}
            </ul>
          </Card>

          <Card className="h-fit">
            <CardHeader title="Skadedekning på direktebooking" icon={<ShieldCheck className="h-4 w-4 text-fjord-500" />} />
            {terms ? (
              <div className="space-y-4 px-5 pb-5 text-sm">
                <div>
                  <p className="mb-2 font-medium">Standard for alle eiendommer</p>
                  <ProtectionEditor value={terms.protection.default} allowInherit={false} onSave={(setting) => saveTerms({ protection: { propertyId: null, setting } })} />
                </div>
                {properties.length > 0 && (
                  <div className="border-t border-sand-200 pt-4">
                    <p className="mb-2 font-medium">Per eiendom</p>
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
                  <p><b>Skadegebyr:</b> et fast beløp som egen linje i prisen. Gjesten betaler det sammen med oppholdet, og det refunderes ikke.</p>
                  <p>
                    <b>Depositum:</b> gjestens kort lagres ved bookingen, og beløpet reserveres på kortet noen dager før innsjekk. Det trekkes ikke med mindre du trekker det med en begrunnelse, og reservasjonen frigis automatisk etter utsjekk. Kortreservasjoner varer normalt bare rundt 7 dager, så lange opphold får ny reservasjon underveis.
                  </p>
                  <p>Beløpene er {terms.pricesIncludeVat ? "inkludert" : "ekskludert"} mva, som prisene dine ellers.</p>
                  {!terms.stripeReady && !demo && <p className="text-sol-600">Stripe er ikke koblet til ennå. Depositum og skadegebyr tas først når kortbetaling er satt opp under Betalingsoppsett.</p>}
                </div>
              </div>
            ) : (
              <p className="px-5 pb-5 text-sm text-muted">{error ? "" : "Henter …"}</p>
            )}
          </Card>
        </div>
      )}

      {tab === "cancel" && (
        <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
          <Card>
            <CardHeader title="Avbestillingsregel for direktebookinger" />
            {terms ? (
              <div className="space-y-5 px-5 pb-5 text-sm">
                <div>
                  <p className="mb-2 font-medium">Standard for alle eiendommer</p>
                  <PolicySelect policies={terms.policies} value={terms.cancellation.defaultId} allowInherit={false} onSave={(policyId) => saveTerms({ cancellation: { propertyId: null, policyId } })} />
                </div>
                {properties.length > 0 && (
                  <div className="border-t border-sand-200 pt-4">
                    <p className="mb-2 font-medium">Per eiendom</p>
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
              <p className="px-5 pb-5 text-sm text-muted">{error ? "" : "Henter …"}</p>
            )}
          </Card>
          <Card className="h-fit p-5 text-xs text-muted">
            <p className="text-sm font-semibold text-ink">Slik brukes regelen</p>
            <ul className="mt-2 space-y-1.5">
              <li>Gjesten ser regelen på bookingsiden og betalingssiden før betaling.</li>
              <li>Regelen som gjaldt da gjesten betalte, lagres på betalingen. Endrer du regelen senere, gjelder den bare nye bookinger.</li>
              <li>Når du avbestiller en direktebooking, regnes refusjonen ut fra regelen. Du kan velge å refundere et annet beløp.</li>
              <li>Bookinger fra Airbnb, Booking.com og andre kanaler følger kanalens egne regler.</li>
            </ul>
          </Card>
        </div>
      )}

      {tab === "contract" && (
        <Card className="max-w-xl p-6">
          <div className="flex items-center gap-2">
            <p className="font-semibold">Leieavtale med signering</p>
            <Badge tone="neutral">Kommer snart</Badge>
          </div>
          <p className="mt-2 text-sm text-muted">Utsending og signering av leieavtale er ikke klart ennå. Avbestillingsregelen og eventuelt depositum vises for gjesten før betaling allerede nå.</p>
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
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const current = policies.find((p) => p.id === value);
  return (
    <div className={compact ? "flex items-center gap-2" : ""}>
      <select
        className={`${field} ${compact ? "w-44" : "w-full max-w-xs"}`}
        value={value ?? ""}
        disabled={busy}
        aria-label="Avbestillingsregel"
        onChange={async (e) => {
          setBusy(true);
          const err = await onSave((e.target.value || null) as CancellationPolicyId | null);
          setBusy(false);
          setNote(err ?? "Lagret");
        }}
      >
        {allowInherit && <option value="">Følger standard</option>}
        {policies.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
      {note && <span className={`text-xs ${note === "Lagret" ? "text-emerald-700" : "text-rose-700"} ${compact ? "" : "ml-2"}`}>{note}</span>}
      {!compact && current && (
        <ul className="mt-2 space-y-0.5 text-xs text-muted">
          {current.lines.map((l) => (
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
  const [note, setNote] = useState<string | null>(null);
  const kroner = (s: string) => Math.round((Number(s.replace(/\s/g, "").replace(",", ".")) || 0) * 100);

  async function save() {
    setBusy(true);
    const err = await onSave(
      mode === "inherit"
        ? null
        : { mode, feeAmount: mode === "fee" ? kroner(fee) : 0, depositAmount: mode === "deposit" ? kroner(deposit) : 0, holdDaysBefore: Number(before) || 0, releaseDaysAfter: Number(after) || 0 },
    );
    setBusy(false);
    setNote(err ?? "Lagret");
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <select className={`${field} w-40`} value={mode} aria-label="Skadedekning" onChange={(e) => { setMode(e.target.value as typeof mode); setNote(null); }}>
          {allowInherit && <option value="inherit">Følger standard</option>}
          <option value="none">Ingen</option>
          <option value="fee">Skadegebyr</option>
          <option value="deposit">Depositum</option>
        </select>
        {mode === "fee" && (
          <label className="flex items-center gap-1.5">
            <input inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} className={`${field} w-24 text-right tabular-nums`} aria-label="Skadegebyr i kroner" />
            <span className="text-xs text-muted">kr</span>
          </label>
        )}
        {mode === "deposit" && (
          <label className="flex items-center gap-1.5">
            <input inputMode="decimal" value={deposit} onChange={(e) => setDeposit(e.target.value)} className={`${field} w-24 text-right tabular-nums`} aria-label="Depositum i kroner" />
            <span className="text-xs text-muted">kr</span>
          </label>
        )}
        <Button size="sm" disabled={busy} onClick={save}>{busy ? "Lagrer …" : "Lagre"}</Button>
        {note && <span className={`text-xs ${note === "Lagret" ? "text-emerald-700" : "text-rose-700"}`}>{note}</span>}
      </div>
      {mode === "deposit" && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          Reserver
          <input inputMode="numeric" value={before} onChange={(e) => setBefore(e.target.value)} className={`${field} h-8 w-12 text-center`} aria-label="Dager før innsjekk" />
          dager før innsjekk, frigi
          <input inputMode="numeric" value={after} onChange={(e) => setAfter(e.target.value)} className={`${field} h-8 w-12 text-center`} aria-label="Dager etter utsjekk" />
          dager etter utsjekk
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
  const money = (v: number) => formatMoney(v, hold.currency);

  async function act(body: { action: "place" | "release" | "capture"; amount?: number; reason?: string }) {
    setBusy(true);
    setError(null);
    const r = await call(`/api/payments/deposits/${hold.id}`, { method: "POST", body: JSON.stringify(body) });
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
            {hold.status === "scheduled" && ` · reserveres ${day(hold.holdOn)}`}
            {hold.status === "held" && ` · frigis ${day(hold.releaseOn)}`}
          </p>
        </div>
        <span className="w-24 text-right tabular-nums">{money(hold.amount)}</span>
        <Badge tone={HOLD[hold.status].tone}>{HOLD[hold.status].label}</Badge>
        {(hold.status === "scheduled" || hold.status === "failed") && (
          <>
            <Button size="sm" disabled={busy} onClick={() => act({ action: "place" })}>{hold.status === "failed" ? "Prøv igjen" : "Reserver nå"}</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => act({ action: "release" })}>Avlys</Button>
          </>
        )}
        {hold.status === "held" && (
          <>
            <Button size="sm" disabled={busy} onClick={() => act({ action: "release" })}>Frigi</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setCapturing((v) => !v)}>Trekk</Button>
          </>
        )}
      </div>
      {hold.status === "captured" && (
        <p className="mt-1 text-xs text-muted">Trukket {money(hold.capturedAmount)}{hold.captureReason ? `: ${hold.captureReason}` : ""}</p>
      )}
      {hold.status === "failed" && hold.lastError && <p className="mt-1 text-xs text-sol-600">{hold.lastError}</p>}
      {capturing && hold.status === "held" && (
        <div className="mt-3 flex flex-wrap items-end gap-2 rounded-xl bg-sand-50 p-3 ring-1 ring-sand-200">
          <label className="text-xs text-muted">
            Beløp (kr)
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${field} mt-1 block w-28 text-right tabular-nums`} />
          </label>
          <label className="min-w-[200px] flex-1 text-xs text-muted">
            Begrunnelse (lagres)
            <input value={reason} onChange={(e) => setReason(e.target.value)} className={`${field} mt-1 block w-full`} placeholder="F.eks. knust vindu på soverom" />
          </label>
          <Button
            size="sm"
            variant="primary"
            disabled={busy || !reason.trim()}
            onClick={() => act({ action: "capture", amount: Math.round((Number(amount.replace(/\s/g, "").replace(",", ".")) || 0) * 100), reason })}
          >
            Trekk fra kortet
          </Button>
          <p className="w-full text-xs text-muted">Resten av reservasjonen frigis. Trekket kan ikke angres her.</p>
        </div>
      )}
      {error && <p className="mt-2 rounded-lg bg-rose-50 px-2 py-1 text-xs text-rose-700">{error}</p>}
    </li>
  );
}
