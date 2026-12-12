"use client";
import clsx from "clsx";

/**
 * AI-nivå: «Forslag» (AI lager utkast, du sender) eller «Halvautomatisk»
 * (AI tar de enkle tingene selv, resten venter på deg). Full autopilot finnes ikke.
 */
export function AiLevel({
  semi,
  onChange,
  hints,
  size = "md",
  label,
}: {
  semi: boolean;
  onChange: (semi: boolean) => void;
  hints: { draft: string; semi: string };
  size?: "sm" | "md";
  label?: string;
}) {
  const opts = [
    { semi: false, text: "Forslag", hint: hints.draft },
    { semi: true, text: "Halvautomatisk", hint: hints.semi },
  ];
  return (
    <div role="radiogroup" aria-label={label ?? "AI-nivå"} className="inline-flex rounded-lg bg-sand-100 p-0.5 ring-1 ring-sand-200">
      {opts.map((o) => (
        <button
          key={o.text}
          type="button"
          role="radio"
          aria-checked={semi === o.semi}
          title={o.hint}
          onClick={() => onChange(o.semi)}
          className={clsx(
            "rounded-md font-medium transition cursor-pointer",
            size === "sm" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]",
            semi === o.semi ? "bg-white text-fjord-900 shadow-sm ring-1 ring-sand-200" : "text-muted hover:text-fjord-800",
          )}
        >
          {o.text}
        </button>
      ))}
    </div>
  );
}
