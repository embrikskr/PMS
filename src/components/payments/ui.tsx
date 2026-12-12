import clsx from "clsx";
import type { Locale } from "@/i18n/config";
import { paymentsText } from "@/i18n/messages/app/payments";
import type { PaymentStatus } from "@/lib/payments/types";

export function Panel({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={clsx("rounded-2xl border border-sand-200 bg-white shadow-[0_1px_2px_rgba(18,32,31,0.04)]", className)}>
      {children}
    </div>
  );
}

type Tone = "neutral" | "green" | "amber" | "red" | "blue" | "fjord";
const tones: Record<Tone, string> = {
  neutral: "bg-sand-100 text-muted ring-sand-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-sol-50 text-sol-600 ring-sol-200",
  red: "bg-rose-50 text-rose-700 ring-rose-200",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
  fjord: "bg-fjord-50 text-fjord-700 ring-fjord-200",
};

export function Pill({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset", tones[tone], className)}>
      {children}
    </span>
  );
}

const STATUS_TONE: Record<PaymentStatus, Tone> = {
  requires_payment: "amber",
  pending: "blue",
  authorized: "blue",
  paid: "green",
  partially_refunded: "fjord",
  refunded: "neutral",
  cancelled: "neutral",
  failed: "red",
  expired: "neutral",
};

export function statusLabel(s: PaymentStatus, locale: Locale = "nb") {
  return paymentsText[locale].status[s];
}

export function StatusPill({ status, locale = "nb" }: { status: PaymentStatus; locale?: Locale }) {
  return <Pill tone={STATUS_TONE[status]}>{statusLabel(status, locale)}</Pill>;
}

export function Btn({
  variant = "secondary",
  className,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" }) {
  return (
    <button
      className={clsx(
        "inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-fjord-800 text-white shadow-sm hover:bg-fjord-700",
        variant === "secondary" && "bg-white text-ink ring-1 ring-sand-300 hover:bg-sand-100",
        variant === "ghost" && "text-muted hover:bg-sand-100 hover:text-ink",
        variant === "danger" && "bg-rose-600 text-white hover:bg-rose-700",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-fjord-400 focus:ring-2 focus:ring-fjord-100";

/**
 * Sidetittel for betalingssidene. Viser ikke «delvis oversatt»-merket selv; `translated` finnes
 * for å ha samme grensesnitt som PageHeader (sidene sender ferdig oversatt tittel).
 */
export function PageTitle({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode; translated?: boolean }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-fjord-900 sm:text-[28px]">{title}</h1>
        {subtitle && typeof subtitle !== "string" && <div className="mt-1 text-sm text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
