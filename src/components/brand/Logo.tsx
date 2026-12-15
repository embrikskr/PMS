import clsx from "clsx";

/** Nordstjernen. Felles for merket og favikonet (src/app/icon.svg). */
const STAR = "M16 5 19.3 12.7 27 16 19.3 19.3 16 27 12.7 19.3 5 16 12.7 12.7Z";

/**
 * Northguest-merket: en oransje nordstjerne i en mørkeblå rute.
 * På mørk bakgrunn (tone="light") blir ruten hvit og stjernen beholder fargen.
 */
export function LogoMark({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={clsx("h-8 w-8", className)}>
      <rect width="32" height="32" rx="8" className={tone === "dark" ? "fill-fjord-800" : "fill-white"} />
      <path d={STAR} fill="#f5a23a" />
    </svg>
  );
}

export function Logo({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <span className={clsx("inline-flex items-center gap-2", className)}>
      <LogoMark tone={tone} />
      <span
        className={clsx(
          "font-display text-[1.6rem] leading-none font-semibold tracking-[-0.02em]",
          tone === "dark" ? "text-fjord-800" : "text-white",
        )}
      >
        north<span className="text-sol-400">guest</span>
      </span>
    </span>
  );
}
