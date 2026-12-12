"use client";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { IdMethod } from "@/lib/identity/types";

const METHODS: { id: IdMethod; label: string; sub: string; country: string; color: string }[] = [
  { id: "no_bankid", label: "BankID", sub: "Norge", country: "NO", color: "bg-[#39134c]" },
  { id: "se_bankid", label: "BankID", sub: "Sverige", country: "SE", color: "bg-[#193e4f]" },
  { id: "dk_mitid", label: "MitID", sub: "Danmark", country: "DK", color: "bg-[#0060e6]" },
  { id: "fi_ftn", label: "Pankkitunnukset", sub: "Suomi", country: "FI", color: "bg-[#003580]" },
];

export function MethodButtons({ token, preferred, demo }: { token: string; preferred: string; demo: boolean }) {
  const [busy, setBusy] = useState<IdMethod | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sorted = [...METHODS].sort((a, b) => Number(b.country === preferred) - Number(a.country === preferred));

  async function start(method: IdMethod) {
    setBusy(method);
    setError(null);
    try {
      const res = await fetch("/api/identity/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, method }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Noe gikk galt");
      window.location.href = data.redirectUrl;
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  return (
    <div className="mt-6 space-y-3">
      {sorted.map((m, i) => (
        <button
          key={m.id}
          onClick={() => start(m.id)}
          disabled={busy !== null}
          className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-4 text-left text-white shadow-sm transition hover:brightness-110 disabled:opacity-60 ${m.color} ${i === 0 ? "h-14" : "h-12"}`}
        >
          <span>
            <span className="font-semibold">{m.label}</span>
            <span className="ml-2 text-sm opacity-80">{m.sub}</span>
          </span>
          {busy === m.id && <Loader2 className="h-5 w-5 animate-spin" />}
        </button>
      ))}
      {demo && <p className="text-center text-xs text-muted">Demo: ingen ekte BankID brukes.</p>}
      {error && (
        <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
