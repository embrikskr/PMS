"use client";
import { useState } from "react";
import { CheckCircle2, FileSignature, Loader2, ScanFace, Wallet } from "lucide-react";
import { ct } from "@/lib/checkin/i18n";
import type { IdCheckStatus } from "@/lib/checkin/types";
import type { GuestLang } from "@/lib/guest-lang";

type Props = {
  token: string;
  lang: GuestLang;
  requireId: boolean;
  requireContract: boolean;
  id: { status: IdCheckStatus; error: string | null };
  contract: { text: string; version: number } | null;
  accepted: { name: string; date: string; version: number | null } | null;
  deposit: { status: string; text: string } | null;
  demo: boolean;
};

export function CheckinSteps(p: Props) {
  const t = ct(p.lang);
  let n = 0;
  return (
    <ol className="mt-6 space-y-4">
      {p.requireId && <IdStep {...p} n={++n} />}
      {p.requireContract && p.contract && <ContractStep {...p} contract={p.contract} n={++n} />}
      {p.deposit && (
        <Step n={++n} title={t.depositTitle} icon={<Wallet className="h-4 w-4" />} done={p.deposit.status === "held" || p.deposit.status === "released"} doneLabel={t.done}>
          <p className="text-sm text-muted">{p.deposit.text}</p>
        </Step>
      )}
    </ol>
  );
}

function Step({ n, title, icon, done, doneLabel, children }: { n: number; title: string; icon: React.ReactNode; done: boolean; doneLabel: string; children: React.ReactNode }) {
  return (
    <li className={`rounded-2xl bg-white p-5 ring-1 ${done ? "ring-emerald-200" : "ring-sand-200"}`}>
      <div className="flex items-center gap-3">
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${done ? "bg-emerald-100 text-emerald-700" : "bg-fjord-50 text-fjord-700"}`}>
          {done ? <CheckCircle2 className="h-4 w-4" /> : icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted">{`${n}.`}</p>
          <h2 className="font-semibold leading-tight">{title}</h2>
        </div>
        {done && <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">{doneLabel}</span>}
      </div>
      <div className="mt-3">{children}</div>
    </li>
  );
}

function IdStep({ token, lang, id, demo, n }: Props & { n: number }) {
  const t = ct(lang);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = id.status === "verified" || id.status === "manual";

  async function start() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/checkin/${token}/id`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lang }) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok && data?.redirectUrl) {
      window.location.href = data.redirectUrl;
      return;
    }
    setBusy(false);
    setError(lang === "nb" && data?.error ? data.error : t.error);
  }

  return (
    <Step n={n} title={t.idTitle} icon={<ScanFace className="h-4 w-4" />} done={done} doneLabel={t.done}>
      {done ? (
        <p className="text-sm text-emerald-700">{id.status === "manual" ? t.idManual : t.idVerified}</p>
      ) : id.status === "processing" ? (
        <p className="text-sm text-muted">{t.idProcessing}</p>
      ) : (
        <>
          <p className="text-sm text-muted">{t.idText}</p>
          {id.status === "failed" && <p className="mt-3 rounded-xl bg-sol-50 p-3 text-sm text-sol-600">{t.idFailed}</p>}
          <button
            onClick={start}
            disabled={busy}
            className="mt-4 inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-fjord-700 px-5 text-sm font-semibold text-white hover:bg-fjord-800 disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {id.status === "failed" || id.status === "pending" ? t.idRetry : t.idStart}
          </button>
          {demo && <p className="mt-2 text-xs text-muted">{t.idDemo}</p>}
          {error && (
            <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">
              {error}
            </p>
          )}
        </>
      )}
    </Step>
  );
}

function ContractStep({ token, lang, contract, accepted, n }: Props & { contract: { text: string; version: number }; n: number }) {
  const t = ct(lang);
  const [ok, setOk] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(accepted && accepted.version === contract.version ? accepted : null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ok) return setError(t.contractErrAccept);
    if (name.trim().split(/\s+/).length < 2) return setError(t.contractErrName);
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/checkin/${token}/contract`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ accepted: true, name, version: contract.version }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (res?.ok) {
      window.location.reload();
      setDone({ name: data.name, date: new Date(data.acceptedAt).toLocaleString(), version: data.version });
      return;
    }
    setError(data?.code === "changed" ? t.contractChanged : data?.code === "name" ? t.contractErrName : t.error);
    if (data?.code === "changed") setTimeout(() => window.location.reload(), 1500);
  }

  return (
    <Step n={n} title={t.contractTitle} icon={<FileSignature className="h-4 w-4" />} done={Boolean(done)} doneLabel={t.done}>
      <div className="max-h-72 overflow-y-auto whitespace-pre-line rounded-xl bg-sand-50 p-4 text-sm leading-relaxed ring-1 ring-sand-200" tabIndex={0}>
        {contract.text}
      </div>
      <p className="mt-1 text-right text-xs text-muted">{t.contractVersion(contract.version)}</p>
      {done ? (
        <p className="mt-3 text-sm text-emerald-700">{t.contractAccepted(done.name, done.date)}</p>
      ) : (
        <form onSubmit={submit} className="mt-3 space-y-3">
          <label className="flex cursor-pointer items-start gap-2 text-sm">
            <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-0.5 h-4 w-4 accent-fjord-700" />
            <span>{t.contractAccept}</span>
          </label>
          <label className="block text-sm">
            <span className="font-medium">{t.contractName}</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              maxLength={120}
              className="mt-1 block h-11 w-full rounded-xl bg-white px-3 ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-fjord-500"
            />
            <span className="mt-1 block text-xs text-muted">{t.contractNameHelp}</span>
          </label>
          <button type="submit" disabled={busy} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-fjord-700 px-5 text-sm font-semibold text-white hover:bg-fjord-800 disabled:opacity-60">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {t.contractSubmit}
          </button>
          {error && (
            <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
    </Step>
  );
}
