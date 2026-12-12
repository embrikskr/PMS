import clsx from "clsx";

/**
 * Fjordly-merket: en hytte med lys i vinduet, speilet i fjorden.
 * Bølgen er skåret ut av huset, så merket fungerer i én farge.
 */
export function LogoMark({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  const body = tone === "dark" ? "#1c6978" : "#ffffff";
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={clsx("h-8 w-8", className)}>
      <defs>
        <mask id={`fjordly-wave-${tone}`}>
          <rect width="32" height="32" fill="#fff" />
          <path d="M2 21.2c4.6-3 9 2.6 14 0s9.4-3 14 0v2.4c-4.6-3-9-.4-14 2.2s-9.4-2.2-14 .2z" fill="#000" />
        </mask>
      </defs>
      <path d="M3 14.4 16 3l13 11.4V29H3z" fill={body} mask={`url(#fjordly-wave-${tone})`} />
      <rect x="13.6" y="11" width="4.8" height="5.6" rx="0.8" fill="#f5a23a" />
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
        fjordly
      </span>
    </span>
  );
}
