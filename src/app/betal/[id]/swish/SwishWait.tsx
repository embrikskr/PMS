"use client";
import { useEffect, useState } from "react";
import { Loader2, Smartphone } from "lucide-react";

/** Venter på at gjesten godkjenner i Swish-appen, og sender videre til kvitteringen. */
export function SwishWait({ paymentId, appUrl, qrToken, receiptUrl }: { paymentId: string; appUrl: string | null; qrToken: string | null; receiptUrl: string }) {
  const [mobile, setMobile] = useState<boolean | null>(null);
  const [status, setStatus] = useState("pending");

  useEffect(() => {
    setMobile(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
  }, []);

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/payments/${paymentId}/sync`, { method: "POST" });
        const data = (await res.json()) as { status?: string };
        if (stop || !data.status) return;
        setStatus(data.status);
        if (data.status !== "pending") window.location.href = receiptUrl;
      } catch {}
    };
    const t = setInterval(tick, 3000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [paymentId, receiptUrl]);

  return (
    <div className="mt-5 space-y-4 text-center">
      {mobile && appUrl && (
        <a href={appUrl} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1f8a5b] font-semibold text-white shadow-sm">
          <Smartphone className="h-5 w-5" /> Öppna Swish
        </a>
      )}
      {mobile === false && qrToken && (
        <div className="rounded-2xl bg-white p-4 ring-1 ring-sand-200">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/swish/qr?token=${encodeURIComponent(qrToken)}`} alt="QR-kod för Swish" width={240} height={240} className="mx-auto" />
          <p className="mt-3 text-sm text-muted">Öppna Swish-appen och skanna koden.</p>
        </div>
      )}
      <p className="flex items-center justify-center gap-2 text-sm text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> {status === "pending" ? "Väntar på att du godkänner i Swish …" : "Klart, skickar dig vidare …"}
      </p>
    </div>
  );
}
