"use client";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { CardMarks, SwishMark, VippsMark } from "@/components/payments/marks";

type Choice = "vipps" | "stripe" | "swish";

export function PayButtons({
  paymentId,
  options,
  labels = { card: "Betal med kort", notSetUp: "Verten har ikke satt opp kortbetaling ennå. Kontakt verten.", error: "Noe gikk galt" },
}: {
  paymentId: string;
  options: Choice[];
  /** Tekster på gjestens språk. */
  labels?: { card: string; notSetUp: string; error: string };
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pay(method: Choice) {
    setBusy(method);
    setError(null);
    try {
      const res = await fetch(`/api/payments/${paymentId}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(labels.error);
      // Vipps: åpne redirectUrl direkte (ikke i iframe), slik Vipps MobilePay krever.
      window.location.href = data.redirectUrl;
    } catch (e) {
      setError((e as Error).message || labels.error);
      setBusy(null);
    }
  }

  if (options.length === 0)
    return <p className="rounded-xl bg-sand-100 p-3 text-sm text-muted">{labels.notSetUp}</p>;

  return (
    <div className="space-y-3">
      {options.includes("swish") && (
        <button
          onClick={() => pay("swish")}
          disabled={busy !== null}
          className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1f8a5b] font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60"
        >
          {busy === "swish" ? <Loader2 className="h-5 w-5 animate-spin" /> : <>Betala med <span className="font-bold">Swish</span></>}
        </button>
      )}
      {options.includes("vipps") && (
        <button
          onClick={() => pay("vipps")}
          disabled={busy !== null}
          className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#ff5b24] font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60"
        >
          {busy === "vipps" ? <Loader2 className="h-5 w-5 animate-spin" /> : <>Betal med <span className="font-bold">Vipps MobilePay</span></>}
        </button>
      )}
      {options.includes("stripe") && (
        <button
          onClick={() => pay("stripe")}
          disabled={busy !== null}
          className="flex h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-fjord-800 font-semibold text-white shadow-sm transition hover:bg-fjord-700 disabled:opacity-60"
        >
          {busy === "stripe" ? <Loader2 className="h-5 w-5 animate-spin" /> : labels.card}
        </button>
      )}
      <div className="flex items-center justify-center gap-3 pt-1">
        {options.includes("swish") && <SwishMark />}
        {options.includes("vipps") && <VippsMark />}
        {options.includes("stripe") && <CardMarks />}
      </div>
      {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">{error}</p>}
    </div>
  );
}
