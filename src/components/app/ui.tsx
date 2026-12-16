"use client";
import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { ImageOff } from "lucide-react";
import { initials } from "@/lib/app/format";
import { useAppT } from "./AppI18n";

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={clsx(
        "rounded-2xl border border-sand-200 shadow-[0_1px_2px_rgba(18,32,31,0.04)]",
        !/(^|\s)bg-(?!\[linear)/.test(className ?? "") && "bg-white",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  icon,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("flex items-start justify-between gap-3 px-5 pt-4 pb-3", className)}>
      <div className="flex items-center gap-2.5 min-w-0">
        {icon}
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-ink truncate">{title}</h3>
          {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

type Tone = "neutral" | "green" | "amber" | "red" | "blue" | "violet" | "fjord";
const tones: Record<Tone, string> = {
  neutral: "bg-sand-100 text-muted ring-sand-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-sol-50 text-sol-600 ring-sol-200",
  red: "bg-rose-50 text-rose-700 ring-rose-200",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
  fjord: "bg-fjord-50 text-fjord-700 ring-fjord-200",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset whitespace-nowrap", tones[tone], className)}>
      {children}
    </span>
  );
}

export function Button({
  variant = "secondary",
  size = "md",
  className,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "ai"; size?: "sm" | "md" }) {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer",
        size === "sm" ? "h-8 px-3 text-xs" : "h-9 px-3.5 text-sm",
        variant === "primary" && "bg-fjord-800 text-white hover:bg-fjord-700 shadow-sm",
        variant === "secondary" && "bg-white text-ink ring-1 ring-sand-300 hover:bg-sand-100",
        variant === "ghost" && "text-muted hover:bg-sand-100 hover:text-ink",
        // Polaris AI-knappen: samme fjord-stil som resten, ingen egen «AI-farge».
        variant === "ai" && "bg-fjord-800 text-white hover:bg-fjord-700 shadow-sm",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Avatar({ name, color, size = 32, className }: { name: string; color: string; size?: number; className?: string }) {
  return (
    <span
      className={clsx("inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white", className)}
      style={{ width: size, height: size, background: color, fontSize: size * 0.38 }}
    >
      {initials(name)}
    </span>
  );
}

/** Bilde med pen fallback hvis bildet ikke laster. */
export function Photo({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && el.complete && el.naturalWidth === 0) setFailed(true);
  }, [src]);
  // Tom adresse (eiendom uten bilder): vis plassholderen med en gang, ikke et <img src="">.
  if (failed || !src)
    return (
      <div className={clsx("flex items-center justify-center bg-[linear-gradient(135deg,#c1d3eb,#22426d)] text-white/70", className)}>
        <ImageOff className="h-5 w-5" />
      </div>
    );
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={clsx("object-cover", className)} />;
}

export function PageHeader({
  title,
  subtitle,
  actions,
  translated,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  /** Siden er helt oversatt: da vises ikke «delvis oversatt»-merket. */
  translated?: boolean;
}) {
  const { locale, a } = useAppT();
  const tr = (x: string) => a.pageText[x] ?? x;
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-fjord-900">{tr(title)}</h1>
        {/* Embrik 12.12: ingen beskrivende undertekster under sidetitler. Bare faktaelementer (f.eks. kontaktinfo) vises. */}
        {subtitle && typeof subtitle !== "string" && <div className="mt-1 text-sm text-muted">{subtitle}</div>}
        {locale !== "nb" && !translated && <p className="mt-2 inline-block rounded-lg bg-sand-100 px-2 py-1 text-xs text-muted">{a.partial}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({
  label,
  value,
  delta,
  hint,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  delta?: number;
  hint?: string;
  icon?: React.ReactNode;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted">{label}</span>
        {icon && <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-fjord-100 text-fjord-700">{icon}</span>}
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-ink tabular-nums">{value}</div>
      <div className="mt-1 flex items-center gap-1.5 text-xs">
        {delta !== undefined && (
          <span className={clsx("font-medium", delta >= 0 ? "text-emerald-600" : "text-rose-600")}>
            {delta >= 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(1)} %
          </span>
        )}
        {hint && <span className="text-muted">{hint}</span>}
      </div>
    </Card>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: { id: T; label: React.ReactNode; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={clsx("inline-flex rounded-xl bg-sand-100 p-1 ring-1 ring-sand-200", className)}>
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={clsx(
            "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer",
            value === t.id ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink",
          )}
        >
          {t.label}
          {t.count !== undefined && <span className="rounded-full bg-sand-200 px-1.5 text-[10px] text-muted">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange?: (v: boolean) => void; label?: string }) {
  const [local, setLocal] = useState(on);
  const value = onChange ? on : local;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label={label}
      onClick={() => (onChange ? onChange(!value) : setLocal(!value))}
      className={clsx("relative h-5 w-9 rounded-full transition cursor-pointer", value ? "bg-fjord-500" : "bg-sand-300")}
    >
      <span className={clsx("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", value ? "left-[18px]" : "left-0.5")} />
    </button>
  );
}

export function Progress({ value, className, color = "bg-fjord-500" }: { value: number; className?: string; color?: string }) {
  return (
    <div className={clsx("h-1.5 w-full overflow-hidden rounded-full bg-sand-200", className)}>
      <div className={clsx("h-full rounded-full", color)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Empty({ icon, title, text }: { icon: React.ReactNode; title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="mb-3 rounded-2xl bg-sand-100 p-3 text-fjord-400">{icon}</div>
      <p className="font-medium text-ink">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
    </div>
  );
}
