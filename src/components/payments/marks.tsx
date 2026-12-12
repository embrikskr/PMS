import clsx from "clsx";
import type { Locale } from "@/i18n/config";
import { paymentsText } from "@/i18n/messages/app/payments";

/** Enkle merker for betalingsmåter. Bytt til offisielle logoer fra leverandørenes merkevaresider før lansering. */
export function VippsMark({ className }: { className?: string }) {
  return (
    <span
      className={clsx("inline-flex items-center rounded-md bg-[#ff5b24] px-2 py-1 text-[11px] font-bold leading-none tracking-tight text-white", className)}
      aria-label="Vipps MobilePay"
    >
      Vipps<span className="ml-1 font-semibold opacity-90">MobilePay</span>
    </span>
  );
}

export function SwishMark({ className }: { className?: string }) {
  return (
    <span
      className={clsx("inline-flex items-center rounded-md bg-[#1f8a5b] px-2 py-1 text-[11px] font-bold leading-none tracking-tight text-white", className)}
      aria-label="Swish"
    >
      Swish
    </span>
  );
}

export function CardMarks({ className }: { className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-1", className)} aria-label="Visa, Mastercard, Apple Pay, Google Pay">
      <span className="rounded-md bg-[#1a1f71] px-1.5 py-1 text-[10px] font-extrabold italic leading-none text-white">VISA</span>
      <svg viewBox="0 0 32 20" className="h-5 w-8" aria-hidden="true">
        <rect width="32" height="20" rx="4" fill="#111" />
        <circle cx="13" cy="10" r="6" fill="#eb001b" />
        <circle cx="19" cy="10" r="6" fill="#f79e1b" fillOpacity="0.9" />
      </svg>
      <span className="rounded-md bg-black px-1.5 py-1 text-[10px] font-semibold leading-none text-white"> Pay</span>
      <span className="rounded-md bg-white px-1.5 py-1 text-[10px] font-semibold leading-none text-ink ring-1 ring-sand-300">G Pay</span>
    </span>
  );
}

export function ProviderMark({ provider, locale = "nb" }: { provider: string | null; locale?: Locale }) {
  const t = paymentsText[locale];
  if (provider === "vipps") return <VippsMark className="!text-[10px]" />;
  if (provider === "swish") return <SwishMark className="!text-[10px]" />;
  if (provider === "stripe") return <span className="text-xs font-medium text-ink">{t.providerCard}</span>;
  if (provider === "demo") return <span className="text-xs text-muted">{t.providerDemo}</span>;
  return <span className="text-xs text-muted">–</span>;
}
