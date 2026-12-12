import clsx from "clsx";
import { BRAND } from "@/lib/brand";

/**
 * Merket: to døråpninger side om side, utleieren og gjesten. Den røde står foran
 * og er skilt fra den mørke med en tynn luftlinje i bakgrunnsfargen.
 * Fungerer i én farge og ned til 16 px.
 */
export function LogoMark({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  const back = tone === "dark" ? "#151a17" : "#f8f7f3";
  const gap = tone === "dark" ? "#f8f7f3" : "#0c0f0d";
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={clsx("h-8 w-8", className)}>
      <path d="M3 29V13.5a7.5 7.5 0 0 1 15 0V29z" fill={back} />
      <path d="M14 29V13.5a7.5 7.5 0 0 1 15 0V29z" fill="#e2634a" stroke={gap} strokeWidth="2.2" paintOrder="stroke" />
    </svg>
  );
}

export function Logo({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <span className={clsx("inline-flex items-center gap-2", className)}>
      <LogoMark tone={tone} className="h-7 w-7" />
      <span
        className={clsx(
          "font-display text-[1.4rem] leading-none font-bold tracking-[-0.045em]",
          tone === "dark" ? "text-fjord-900" : "text-white",
        )}
      >
        {BRAND.wordmark}
      </span>
    </span>
  );
}
