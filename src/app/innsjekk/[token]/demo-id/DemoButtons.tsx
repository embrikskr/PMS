"use client";
import { useState } from "react";

export function DemoButtons({ token, lang, approve, reject }: { token: string; lang: string; approve: string; reject: string }) {
  const [busy, setBusy] = useState(false);
  async function go(ok: boolean) {
    setBusy(true);
    await fetch(`/api/checkin/${token}/demo`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ approve: ok }) }).catch(() => null);
    window.location.href = `/innsjekk/${token}?lang=${lang}&id=done`;
  }
  return (
    <div className="mt-5 flex gap-2">
      <button disabled={busy} onClick={() => go(false)} className="h-11 flex-1 cursor-pointer rounded-xl text-sm font-semibold ring-1 ring-sand-300 disabled:opacity-60">
        {reject}
      </button>
      <button disabled={busy} onClick={() => go(true)} className="h-11 flex-1 cursor-pointer rounded-xl bg-[#635bff] text-sm font-semibold text-white disabled:opacity-60">
        {approve}
      </button>
    </div>
  );
}
