"use client";
import { useState } from "react";

export function DemoApprove({ token, state }: { token: string; state: string }) {
  const [busy, setBusy] = useState(false);
  async function answer(approve: boolean) {
    setBusy(true);
    await fetch("/api/identity/demo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, state, approve }) });
    window.location.href = `/verifiser/${token}`;
  }
  return (
    <div className="mt-4 grid grid-cols-2 gap-3">
      <button disabled={busy} onClick={() => answer(false)} className="h-12 cursor-pointer rounded-xl bg-white font-medium ring-1 ring-sand-300">
        Avbryt
      </button>
      <button disabled={busy} onClick={() => answer(true)} className="h-12 cursor-pointer rounded-xl bg-[#39134c] font-semibold text-white">
        Godkjenn
      </button>
    </div>
  );
}
