"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Copy, FileSignature, ScanFace } from "lucide-react";
import { Badge, Button, Card, CardHeader, Toggle } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { isoDate } from "@/components/payments/format";
import { htmlLang } from "@/i18n/config";
import { agreementsText } from "@/i18n/messages/app/agreements";
import { channelName } from "@/lib/app/data";
import type { ChannelId } from "@/lib/app/types";
import type { CheckinRequirements, IdCheckStatus } from "@/lib/checkin/types";

type Item = {
  bookingId: string;
  code: string;
  channel: ChannelId;
  checkIn: string;
  checkOut: string;
  guestName: string;
  propertyName: string;
  requireId: boolean;
  requireContract: boolean;
  idStatus: IdCheckStatus;
  idNameMatches: boolean | null;
  idNote: string | null;
  contractAcceptedAt: string | null;
  contractSignedName: string | null;
  contractVersion: number | null;
  link: string | null;
  complete: boolean;
};

type Settings = { default: CheckinRequirements | null; overrides: Record<string, CheckinRequirements>; idDemo: boolean };
type Data = { settings: Settings; items: Item[]; idDemo: boolean };
type Setting = { requireId: boolean; requireContract: boolean; contractText: string };

const ID_TONE: Record<IdCheckStatus, "neutral" | "blue" | "green" | "red" | "amber"> = {
  not_started: "neutral",
  pending: "amber",
  processing: "blue",
  verified: "green",
  failed: "red",
  manual: "green",
};
const field = "rounded-lg bg-white px-2 text-sm ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-fjord-500";

/** Fanen «ID og leiekontrakt» på /app/avtaler: krav per eiendom og status for kommende gjester. */
export function CheckinTab({ properties }: { properties: { id: string; name: string; nickname?: string }[] }) {
  const { locale } = useAppT();
  const all = agreementsText[locale];
  const t = all.contract;
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/checkin").catch(() => null);
    const d = await res?.json().catch(() => null);
    if (res?.ok) setData(d);
    else setError((locale === "nb" && d?.error) || all.error);
  }, [locale, all.error]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(propertyId: string | null, setting: Setting | null): Promise<string | null> {
    const res = await fetch("/api/checkin", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ propertyId, setting }) }).catch(() => null);
    const d = await res?.json().catch(() => null);
    if (!res?.ok) return (locale === "nb" && d?.error) || all.error;
    await load();
    return null;
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_440px]">
      <div className="space-y-6">
        <Card>
          <CardHeader title={t.guestsTitle} />
          {(data?.idDemo ?? false) && <p className="mx-5 mb-3 rounded-xl bg-sol-50 px-3 py-2 text-xs text-sol-600">{t.demo}</p>}
          {error && <p className="mx-5 mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <ul className="divide-y divide-sand-100 border-t border-sand-200">
            {data?.items.map((i) => <GuestRow key={i.bookingId} item={i} onChanged={load} />)}
            {data && data.items.length === 0 && <li className="px-5 py-10 text-center text-sm text-muted">{t.guestsEmpty}</li>}
            {!data && !error && <li className="px-5 py-10 text-center text-sm text-muted">{all.loading}</li>}
          </ul>
        </Card>
        <Card className="p-5 text-xs text-muted">
          <p className="text-sm font-semibold text-ink">{t.howTitle}</p>
          <ul className="mt-2 list-disc space-y-1.5 pl-4">
            {t.how.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="h-fit">
        <CardHeader title={t.title} icon={<ScanFace className="h-4 w-4 text-fjord-500" />} />
        <p className="-mt-1 px-5 pb-3 text-xs text-muted">{t.intro}</p>
        {data ? (
          <div className="space-y-5 border-t border-sand-200 px-5 py-4 text-sm">
            <div>
              <p className="mb-2 font-medium">{t.defaultTitle}</p>
              <RequirementsEditor key={`d-${data.settings.default?.contractVersion ?? 0}`} value={data.settings.default} inherit={false} onSave={(s) => save(null, s)} />
            </div>
            {properties.length > 0 && (
              <div className="border-t border-sand-200 pt-4">
                <p className="mb-2 font-medium">{t.perProperty}</p>
                <ul className="space-y-4">
                  {properties.map((p) => (
                    <li key={p.id}>
                      <p className="mb-1 truncate text-xs text-muted">{p.nickname || p.name}</p>
                      <RequirementsEditor
                        key={`${p.id}-${data.settings.overrides[p.id]?.contractVersion ?? "x"}-${Boolean(data.settings.overrides[p.id])}`}
                        value={data.settings.overrides[p.id] ?? null}
                        inherit
                        onSave={(s) => save(p.id, s)}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <p className="px-5 pb-5 text-sm text-muted">{error ? "" : all.loading}</p>
        )}
      </Card>
    </div>
  );
}

function RequirementsEditor({ value, inherit, onSave }: { value: CheckinRequirements | null; inherit: boolean; onSave: (s: Setting | null) => Promise<string | null> }) {
  const { locale } = useAppT();
  const all = agreementsText[locale];
  const t = all.contract;
  const [own, setOwn] = useState(!inherit || Boolean(value));
  const [requireId, setRequireId] = useState(value?.requireId ?? false);
  const [requireContract, setRequireContract] = useState(value?.requireContract ?? false);
  const [text, setText] = useState(value?.contractText ?? "");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(next?: { own: boolean }) {
    setBusy(true);
    const isOwn = next?.own ?? own;
    const err = await onSave(isOwn ? { requireId, requireContract, contractText: text } : null);
    setBusy(false);
    setNote(err ? { ok: false, text: err } : { ok: true, text: all.saved });
  }

  return (
    <div className="space-y-3">
      {inherit && (
        <select
          className={`${field} h-9 w-48`}
          value={own ? "own" : "inherit"}
          aria-label={t.perProperty}
          onChange={(e) => {
            const v = e.target.value === "own";
            setOwn(v);
            setNote(null);
            if (!v) void save({ own: false });
          }}
        >
          <option value="inherit">{t.useDefault}</option>
          <option value="own">{t.own}</option>
        </select>
      )}
      {own && (
        <>
          <label className="flex items-start gap-3">
            <Toggle on={requireId} onChange={setRequireId} label={t.requireId} />
            <span>
              <span className="block font-medium">{t.requireId}</span>
              <span className="block text-xs text-muted">{t.requireIdHelp}</span>
            </span>
          </label>
          <label className="flex items-start gap-3">
            <Toggle on={requireContract} onChange={setRequireContract} label={t.requireContract} />
            <span>
              <span className="block font-medium">{t.requireContract}</span>
              <span className="block text-xs text-muted">{t.requireContractHelp}</span>
            </span>
          </label>
          <label className="block">
            <span className="flex items-center justify-between text-xs font-medium">
              {t.contractText}
              {value && value.contractVersion > 0 && <span className="font-normal text-muted">{`${t.version} ${value.contractVersion}`}</span>}
            </span>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={inherit ? 4 : 8} placeholder={t.contractPlaceholder} className={`${field} mt-1 block w-full py-2 leading-relaxed`} />
            {inherit && <span className="mt-1 block text-xs text-muted">{t.ownTextHelp}</span>}
          </label>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="primary" disabled={busy} onClick={() => save()}>
              {busy ? all.saving : all.save}
            </Button>
            {note && <span className={`text-xs ${note.ok ? "text-emerald-700" : "text-rose-700"}`}>{note.text}</span>}
          </div>
        </>
      )}
      {!own && note && <span className={`text-xs ${note.ok ? "text-emerald-700" : "text-rose-700"}`}>{note.text}</span>}
    </div>
  );
}

function GuestRow({ item, onChanged }: { item: Item; onChanged: () => Promise<void> }) {
  const { locale } = useAppT();
  const all = agreementsText[locale];
  const t = all.contract;
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [contract, setContract] = useState<{ body: string; version: number } | null>(null);
  const day = (iso: string) => isoDate(iso.slice(0, 10), locale);

  async function post(body: unknown) {
    const res = await fetch("/api/checkin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    return { ok: Boolean(res?.ok), data: await res?.json().catch(() => null) };
  }

  async function copy() {
    setBusy(true);
    const link = item.link ?? (await post({ action: "link", bookingId: item.bookingId })).data?.link;
    setBusy(false);
    if (!link) return;
    await navigator.clipboard?.writeText(link).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    if (!item.link) await onChanged();
  }

  async function manual() {
    const note = window.prompt(t.manualPrompt);
    if (note === null) return;
    setBusy(true);
    await post({ action: "manual", bookingId: item.bookingId, note });
    setBusy(false);
    await onChanged();
  }

  async function showContract() {
    if (contract) return setContract(null);
    const r = await post({ action: "contract", bookingId: item.bookingId });
    if (r.ok) setContract(r.data);
  }

  const idOk = item.idStatus === "verified" || item.idStatus === "manual";
  return (
    <li className="px-5 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[200px] flex-1">
          <p className="font-medium">
            {item.guestName || item.code} <span className="font-normal text-muted">· {channelName(item.channel)}</span>
          </p>
          <p className="text-xs text-muted">
            {item.propertyName} · {day(item.checkIn)}–{day(item.checkOut)}
          </p>
        </div>
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <ScanFace className="h-3.5 w-3.5" />
          {item.requireId ? <Badge tone={ID_TONE[item.idStatus]}>{t.idStatus[item.idStatus]}</Badge> : <Badge>{t.notRequired}</Badge>}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <FileSignature className="h-3.5 w-3.5" />
          {item.requireContract ? <Badge tone={item.contractAcceptedAt ? "green" : "neutral"}>{item.contractAcceptedAt ? t.signed : t.notSigned}</Badge> : <Badge>{t.notRequired}</Badge>}
        </span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1">
        <Button size="sm" variant="ghost" className="-ml-3" disabled={busy} onClick={copy}>
          <Copy className="h-3.5 w-3.5" />
          {copied ? t.copied : t.copyLink}
        </Button>
        {item.requireId && !idOk && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={manual}>
            {t.markManual}
          </Button>
        )}
      </div>
      {item.idNameMatches === false && (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-sol-600">
          <AlertTriangle className="h-3.5 w-3.5" /> {t.nameMismatch}
        </p>
      )}
      {item.idStatus === "manual" && item.idNote && <p className="mt-1 text-xs text-muted">{item.idNote}</p>}
      {item.contractAcceptedAt && (
        <p className="mt-1 text-xs text-muted">
          {`${t.signed}: ${item.contractSignedName ?? ""}, ${new Date(item.contractAcceptedAt).toLocaleString(htmlLang[locale], { dateStyle: "medium", timeStyle: "short" })} · ${t.version} ${item.contractVersion ?? ""} · `}
          <button type="button" onClick={showContract} className="cursor-pointer underline">
            {t.showContract}
          </button>
        </p>
      )}
      {contract && <div className="mt-2 max-h-60 overflow-y-auto whitespace-pre-line rounded-xl bg-sand-50 p-3 text-xs ring-1 ring-sand-200">{contract.body}</div>}
    </li>
  );
}
