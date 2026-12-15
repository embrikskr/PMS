import clsx from "clsx";

/** Firkantet stjerne med midtpunkt (cx, cy), ytre radius r og innerhjørner i. */
const star = (cx: number, cy: number, r: number, i: number) =>
  `M${cx} ${cy - r}L${cx + i} ${cy - i}L${cx + r} ${cy}L${cx + i} ${cy + i}L${cx} ${cy + r}L${cx - i} ${cy + i}L${cx - r} ${cy}L${cx - i} ${cy - i}Z`;

/** Tre strektegnede stjerner. Felles for merket og favikonet (src/app/icon.svg). */
export const LOGO_STARS = { big: star(12, 17, 11, 2.4), top: star(25, 7, 5.5, 1.3), low: star(26, 24, 3.5, 0.9) };

/**
 * Northguest-merket: tre tynne stjerner, den store oransje og de to små i tekstfargen.
 * På mørk bakgrunn (tone="light") blir de små stjernene hvite.
 */
export function LogoMark({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      fill="none"
      strokeWidth={1.5}
      strokeLinejoin="round"
      className={clsx("h-8 w-8", tone === "dark" ? "text-[#141413]" : "text-white", className)}
    >
      <path d={LOGO_STARS.big} stroke="#f5a23a" />
      <path d={LOGO_STARS.top} stroke="currentColor" />
      <path d={LOGO_STARS.low} stroke="currentColor" />
    </svg>
  );
}

export function Logo({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <span className={clsx("inline-flex items-center gap-1.5", className)}>
      <LogoMark tone={tone} className="h-7 w-7" />
      <span
        className={clsx(
          "font-[family-name:var(--font-tight)] text-[1.6rem] leading-none font-semibold tracking-[-0.045em]",
          tone === "dark" ? "text-[#141413]" : "text-white",
        )}
      >
        northguest
      </span>
    </span>
  );
}
