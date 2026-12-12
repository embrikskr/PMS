"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Check, Copy, Fingerprint, Loader2, Send, ShieldCheck, UserCheck, X } from "lucide-react";
import { Badge, Button, Card, CardHeader, Empty, PageHeader, Toggle } from "@/components/app/ui";
import { METHOD_LABEL, type IdMethod, type IdSettings, type VerificationStatus } from "@/lib/identity/types";

interface Item {
  booking: { id: string; code: string; checkIn: string; checkOut: string; channel: string };
  guest: { name: string; country: string; flag: string } | null;
  property: { id: string; name: string } | null;
  verification: {
    id: string;
    status: VerificationStatus;
    method: IdMethod | null;
    verifiedName: string | null;
    ageAtCheckIn: number | null;
    nameMatches: boolean | null;
    error: string | null;
    note: string | null;
    link: string;
    verifiedAt: string | null;
  } | null;
}

const statusUi: Record<VerificationStatus | "none", [string, "green" | "amber" | "red" | "neutral" | "blue"]> = {
  none: ["Ikke bedt om", "neutral"],
  requested: ["Lenke sendt", "blue"],
  started: ["Gjesten logger inn", "blue"],
  verified: ["Bekreftet", "green"],
  mismatch: ["Må sjekkes", "amber"],
  failed: ["Feilet", "red"],
  manual: ["Sjekket manuelt", "green"],
};

const day = (iso: string) => new Date(iso).toLocaleDateString("nb-NO", { day: "numeric", month: "short" });

async function post(payload: unknown) {
  const res = await fetch("/api/identity", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Noe gikk galt");
  return data;
}

export function IdView({ settings, items, demo }: { settings: IdSettings; items: Item[]; demo: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [s, setS] = useState(settings);
  const [manualFor, setManualFor] = useState<string | null>(null);
  const [note, setNote] = useState("");

  async function act(key: string, payload: unknown, after?: (d: { link?: string }) => void) {
    setBusy(key);
    setError(null);
    try {
      const d = await post(payload);
      after?.(d);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function copy(key: string, link: string) {
    await navigator.clipboard?.writeText(link).catch(() => undefined);
    setCopied(key);
    setTimeout(() => setCopied(null), 1500);
  }

  const done = items.filter((i) => i.verification && ["verified", "manual"].includes(i.verification.status)).length;
  const attention = items.filter((i) => i.verification && ["mismatch", "failed"].includes(i.verification.status)).length;
  const soon = items.filter((i) => (!i.verification || !["verified", "manual"].includes(i.verification.status)) && new Date(i.booking.checkIn).getTime() - Date.now() < 3 * 86400000).length;

  return (
    <div>
      <PageHeader
        title="ID-sjekk av gjester"
        subtitle="Gjesten bekrefter seg med BankID, MitID eller finsk bank-ID før innsjekk. Vi lagrer bare navn, fødselsdato og metode, aldri fødselsnummer."
      />
      {demo && <p className="mb-4 rounded-md bg-sky-50 px-4 py-3 text-sm text-sky-800">Demo: BankID simuleres til en avtale med Idura eller Signicat er satt opp (IDV_OIDC_ISSUER, IDV_OIDC_CLIENT_ID, IDV_OIDC_CLIENT_SECRET).</p>}
      {error && <p className="mb-4 rounded-md bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">{error}</p>}

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-muted">Bekreftet av kommende gjester</p>
          <p className="mt-1 text-2xl font-semibold">
            {done}
            <span className="text-base font-normal text-muted"> / {items.length}</span>
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Ankommer innen 3 dager uten ID</p>
          <p className={clsx("mt-1 text-2xl font-semibold", soon && "text-sol-600")}>{soon}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Må sjekkes</p>
          <p className={clsx("mt-1 text-2xl font-semibold", attention && "text-rose-600")}>{attention}</p>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader title="Kommende gjester" icon={<Fingerprint className="h-5 w-5 text-fjord-500" />} />
          {items.length === 0 ? (
            <Empty icon={<UserCheck className="h-6 w-6" />} title="Ingen kommende bookinger" />
          ) : (
            <ul className="divide-y divide-sand-100">
              {items.map((i) => {
                const st = i.verification?.status ?? "none";
                const [label, tone] = statusUi[st];
                const key = i.booking.id;
                return (
                  <li key={key} className="px-5 py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="min-w-[200px] flex-1">
                        <p className="font-medium text-ink">
                          {i.guest?.flag} {i.guest?.name ?? "Gjest"}
                        </p>
                        <p className="text-xs text-muted">
                          {i.property?.name} · {day(i.booking.checkIn)}–{day(i.booking.checkOut)} · {i.booking.code}
                        </p>
                      </div>
                      <div className="text-right">
                        <Badge tone={tone}>{label}</Badge>
                        {i.verification?.method && st !== "requested" && <p className="mt-1 text-xs text-muted">{METHOD_LABEL[i.verification.method]}</p>}
                      </div>
                      <div className="flex gap-2">
                        {!i.verification || st === "failed" ? (
                          <Button size="sm" disabled={busy !== null} onClick={() => act(key, { action: "request", bookingId: i.booking.id }, (d) => d.link && copy(key, d.link))}>
                            {busy === key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                            Be om ID
                          </Button>
                        ) : (
                          !["verified", "manual"].includes(st) && (
                            <Button size="sm" variant="ghost" onClick={() => copy(key, i.verification!.link)}>
                              {copied === key ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                              {copied === key ? "Kopiert" : "Kopier lenke"}
                            </Button>
                          )
                        )}
                        {i.verification && !["verified", "manual"].includes(st) && (
                          <Button size="sm" variant="ghost" onClick={() => setManualFor(manualFor === key ? null : key)}>
                            Sjekket selv
                          </Button>
                        )}
                      </div>
                    </div>
                    {i.verification?.status === "verified" && (
                      <p className="mt-1 text-xs text-muted">
                        {i.verification.verifiedName}
                        {i.verification.ageAtCheckIn !== null && `, ${i.verification.ageAtCheckIn} år ved innsjekk`}
                      </p>
                    )}
                    {i.verification?.error && (
                      <p className="mt-1 text-xs text-sol-600">
                        {i.verification.error}
                        {i.verification.verifiedName && ` (BankID: ${i.verification.verifiedName})`}
                      </p>
                    )}
                    {i.verification?.note && <p className="mt-1 text-xs text-muted">Notat: {i.verification.note}</p>}
                    {manualFor === key && i.verification && (
                      <form
                        className="mt-2 flex gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          act(`m-${key}`, { action: "manual", id: i.verification!.id, note }, () => {
                            setManualFor(null);
                            setNote("");
                          });
                        }}
                      >
                        <input autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="F.eks. «Så pass ved ankomst»" className="h-8 flex-1 rounded-lg bg-white px-3 text-sm ring-1 ring-sand-300" />
                        <Button size="sm" variant="primary" type="submit" disabled={busy !== null}>
                          Lagre
                        </Button>
                        <Button size="sm" variant="ghost" type="button" onClick={() => setManualFor(null)} aria-label="Avbryt">
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Regler" icon={<ShieldCheck className="h-5 w-5 text-fjord-500" />} />
            <div className="space-y-4 px-5 pb-5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span>Krev ID før dørkoden sendes</span>
                <Toggle on={s.requireBeforeCode} onChange={(v) => setS({ ...s, requireBeforeCode: v })} label="Krev ID før dørkoden sendes" />
              </div>
              <label className="flex items-center justify-between gap-3">
                <span>Minstealder for den som booker</span>
                <span className="flex items-center gap-1.5">
                  <input type="number" min={0} max={99} value={s.minAge} onChange={(e) => setS({ ...s, minAge: Number(e.target.value) })} className="h-8 w-16 rounded-lg bg-white px-2 text-right ring-1 ring-sand-300" />
                  <span className="text-xs text-muted">år</span>
                </span>
              </label>
              <p className="text-xs text-muted">Mange hytteeiere krever 25 år. 0 betyr ingen grense.</p>
              <Button variant="primary" size="sm" className="w-full" disabled={busy !== null || JSON.stringify(s) === JSON.stringify(settings)} onClick={() => act("settings", { action: "settings", requireBeforeCode: s.requireBeforeCode, minAge: s.minAge })}>
                Lagre
              </Button>
            </div>
          </Card>
          <Card className="p-5 text-sm text-muted">
            <p className="mb-2 font-semibold text-ink">Hvorfor BankID?</p>
            <p>Ingen av de store internasjonale systemene har nordisk eID. Det stopper falske bookinger og fester i hytta, og gjesten slipper å laste opp bilde av passet.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
