import clsx from "clsx";

/** Fjordly-merket: en fjord mellom to fjell, med sol over. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={clsx("h-8 w-8", className)}>
      <rect width="32" height="32" rx="9" fill="#0f3d3e" />
      <circle cx="21.5" cy="10.5" r="3.5" fill="#e8b04b" />
      <path d="M4 25 L12 12 L17 19 L20 15 L28 25 Z" fill="#a9d2ce" />
      <path d="M4 25 Q16 21 28 25 L28 28 L4 28 Z" fill="#23716c" />
    </svg>
  );
}

export function Logo({
  className,
  tone = "dark",
}: {
  className?: string;
  tone?: "dark" | "light";
}) {
  return (
    <span className={clsx("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span
        className={clsx(
          "font-display text-xl font-semibold tracking-tight",
          tone === "dark" ? "text-fjord-800" : "text-white",
        )}
      >
        Fjordly
      </span>
    </span>
  );
}
