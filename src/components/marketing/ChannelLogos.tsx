import clsx from "clsx";
import { brandIcons, type BrandIconKey } from "./brand-icons";

/** Ikon for en merkevare fra Simple Icons. */
export function BrandIcon({ name, className, mono }: { name: BrandIconKey; className?: string; mono?: boolean }) {
  const icon = brandIcons[name];
  return (
    <svg viewBox="0 0 24 24" role="img" aria-label={icon.title} className={clsx("h-6 w-6", className)}>
      <path d={icon.path} fill={mono ? "currentColor" : icon.hex} />
    </svg>
  );
}

/** Ordmerke for merkevarer uten ikon i Simple Icons (Vrbo, Fiken …). */
export function Wordmark({ name, color, className }: { name: string; color: string; className?: string }) {
  return (
    <span className={clsx("font-bold tracking-tight", className)} style={{ color }}>
      {name}
    </span>
  );
}

/** Rad med kanal-logoer til forsiden. */
/** tiles: hvite brikker med logoene i egne farger, til bruk på mørk bakgrunn. */
export function ChannelStrip({ className, mono, tiles, more }: { className?: string; mono?: boolean; tiles?: boolean; /** Tekst på siste brikke, f.eks. «+ flere». */ more?: string }) {
  const items: ({ icon: BrandIconKey; label: string } | { word: string; color: string })[] = [
    { icon: "airbnb", label: "Airbnb" },
    { icon: "booking", label: "Booking.com" },
    { word: "Vrbo", color: "#245ABC" },
    { icon: "expedia", label: "Expedia" },
    { icon: "google", label: "Google" },
  ];
  return (
    <ul className={clsx("flex flex-wrap items-center justify-center", tiles ? "gap-2.5" : "gap-x-10 gap-y-6", className)}>
      {items.map((it) =>
        "icon" in it ? (
          <li
            key={it.label}
            className={clsx(
              "flex items-center font-semibold",
              tiles ? "h-11 gap-2 rounded-md bg-white px-3.5 text-sm text-ink shadow-sm" : "gap-2.5 text-lg text-fjord-900/80",
            )}
          >
            <BrandIcon name={it.icon} mono={mono && !tiles} className={tiles ? "h-5 w-5" : "h-7 w-7"} />
            <span>{it.label}</span>
          </li>
        ) : (
          <li key={it.word} className={clsx(tiles ? "flex h-11 items-center rounded-md bg-white px-3.5 text-lg shadow-sm" : "text-2xl")}>
            <Wordmark name={it.word} color={mono && !tiles ? "currentColor" : it.color} />
          </li>
        ),
      )}
      {more && (
        <li className={clsx("flex items-center font-semibold", tiles ? "h-11 rounded-md bg-white px-3.5 text-sm text-ink/70 shadow-sm" : "text-lg text-fjord-900/60")}>{more}</li>
      )}
    </ul>
  );
}

/** Liten rund kanalbrikke, brukt i produktillustrasjoner. */
export function ChannelDot({ channel, className }: { channel: "airbnb" | "booking" | "vrbo" | "direct"; className?: string }) {
  const base = "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-black/5";
  if (channel === "airbnb" || channel === "booking")
    return (
      <span className={clsx(base, className)}>
        <BrandIcon name={channel} className="h-3.5 w-3.5" />
      </span>
    );
  return (
    <span
      className={clsx(base, "text-[9px] font-bold text-white", className)}
      style={{ background: channel === "vrbo" ? "#245ABC" : "#22426d" }}
      aria-label={channel === "vrbo" ? "Vrbo" : "Direkte"}
    >
      {channel === "vrbo" ? "V" : "F"}
    </span>
  );
}
