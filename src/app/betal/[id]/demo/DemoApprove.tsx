"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function DemoApprove({
  paymentId,
  vipps,
  lang = "nb",
  labels = { cancel: "Avbryt", pay: "Betal", approve: "Godkjenn" },
}: {
  paymentId: string;
  vipps: boolean;
  /** Gjestens språk: følger med videre til kvittering/betalingsside. */
  lang?: string;
  labels?: { cancel: string; pay: string; approve: string };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function go(approve: boolean) {
    setBusy(true);
    await fetch(`/api/payments/${paymentId}/demo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approve }),
    });
    router.push(approve ? `/betal/${paymentId}/kvittering?lang=${lang}` : `/betal/${paymentId}?avbrutt=1&lang=${lang}`);
  }
  return (
    <div className="mt-4 grid grid-cols-2 gap-3">
      <button onClick={() => go(false)} disabled={busy} className="h-12 cursor-pointer rounded-xl bg-white font-medium text-ink ring-1 ring-sand-300 hover:bg-sand-100">
        {labels.cancel}
      </button>
      <button
        onClick={() => go(true)}
        disabled={busy}
        className={`h-12 cursor-pointer rounded-xl font-semibold text-white ${vipps ? "bg-[#ff5b24]" : "bg-fjord-800"}`}
      >
        {vipps ? labels.approve : labels.pay}
      </button>
    </div>
  );
}
