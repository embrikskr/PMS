"use client";
import { useState } from "react";
import { FileSignature, Loader2 } from "lucide-react";
import { Btn, Pill } from "@/components/payments/ui";
import { useAppT } from "@/components/app/AppI18n";
import { isoDate, nokPrice } from "@/components/payments/format";
import { billingText } from "@/i18n/messages/app/billing";
import { getNumberLocale } from "@/lib/app/format";
import { planName } from "@/lib/billing/plans";
import type { BillingOffer } from "@/lib/payments/types";

export function OfferCard({ offer }: { offer: BillingOffer }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { locale } = useAppT();
  const t = billingText[locale].offer;
  const per = offer.interval === "year" ? t.year : t.month;
  const total = offer.pricing === "per_unit" ? offer.amount * offer.units : offer.amount;

  async function accept() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/billing/offers/${offer.id}/accept`, { method: "POST" });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.url) {
      setError((locale === "nb" && data?.error) || t.error);
      setBusy(false);
      return;
    }
    window.location.href = data.url;
  }

  return (
    <div className="mb-8 overflow-hidden rounded-2xl border border-fjord-300 bg-white shadow-sm">
      <div className="flex items-center gap-2 bg-fjord-800 px-6 py-3 text-white">
        <FileSignature className="h-4 w-4" />
        <span className="text-sm font-medium">{t.to(offer.customerName)}</span>
        {offer.validUntil && (
          <span className="ml-auto text-xs opacity-80">
            {t.validUntil(isoDate(offer.validUntil, locale, { day: "numeric", month: "long" }))}
          </span>
        )}
      </div>
      <div className="grid gap-6 p-6 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-4xl font-semibold tabular-nums text-fjord-900">{nokPrice(total, locale)}</span>
            <span className="text-sm text-muted">{t.exVat(per)}</span>
          </div>
          <p className="mt-1 text-sm text-muted">
            {t.summary(planName(offer.plan), offer.units)}
            {offer.pricing === "per_unit" ? t.perUnit(nokPrice(offer.amount, locale), per) : t.flat}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {offer.directBookingFeeBps !== null && (
              <Pill tone="fjord">
                {t.fee((offer.directBookingFeeBps / 100).toLocaleString(getNumberLocale()))}
              </Pill>
            )}
          </div>
          {offer.note && <p className="mt-4 whitespace-pre-line rounded-xl bg-sand-50 p-3 text-sm text-ink">{offer.note}</p>}
        </div>
        <Btn variant="primary" className="h-11 px-6" onClick={accept} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t.accept}
        </Btn>
      </div>
      {error && <p className="mx-6 mb-6 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    </div>
  );
}
