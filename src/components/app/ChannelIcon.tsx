"use client";
import clsx from "clsx";
import { brandPaths } from "./brandPaths";
import type { ChannelId } from "@/lib/app/types";
import { useI18n } from "@/i18n/client";
import { shellText } from "@/i18n/messages/app/shell";

const titles: Record<ChannelId, string> = {
  airbnb: "Airbnb",
  booking: "Booking.com",
  vrbo: "Vrbo",
  expedia: "Expedia",
  google: "Google",
  direct: "",
};

/** Kanalikon i en liten hvit flis. Bruker Simple Icons-paths der de finnes. */
export function ChannelIcon({
  channel,
  size = 20,
  className,
  bare = false,
}: {
  channel: ChannelId | "tripadvisor" | "vipps" | "stripe";
  size?: number;
  className?: string;
  bare?: boolean;
}) {
  // Uten <I18nProvider> lenger opp gir useI18n norsk.
  const direct = shellText[useI18n().locale].channelDirect;
  const title = channel === "direct" ? direct : channel in titles ? titles[channel as ChannelId] : channel;
  let inner: React.ReactNode;
  if (channel === "vrbo") {
    inner = (
      <>
        <rect width="24" height="24" rx="6" fill="#245ABC" />
        <text x="12" y="15.5" fontFamily="Arial, sans-serif" fontSize="8" fontWeight="700" fill="#fff" textAnchor="middle">
          vrbo
        </text>
      </>
    );
  } else if (channel === "vipps") {
    inner = (
      <>
        <rect width="24" height="24" rx="6" fill="#FF5B24" />
        <text x="12" y="15.8" fontFamily="Arial, sans-serif" fontSize="8.5" fontWeight="700" fill="#fff" textAnchor="middle">
          vipps
        </text>
      </>
    );
  } else if (channel === "direct") {
    inner = (
      <>
        <rect width="24" height="24" rx="6" fill="#255fac" />
        <circle cx="16" cy="8" r="2.6" fill="#f5a23a" />
        <path d="M4 19 L10 10 L13.5 15 L15.5 12.5 L20 19 Z" fill="#bfd3ed" />
      </>
    );
  } else {
    const b = brandPaths[channel];
    inner = <path d={b.path} fill={b.hex} />;
  }
  const svg = (
    <svg viewBox="0 0 24 24" width={bare ? size : size * 0.72} height={bare ? size : size * 0.72} aria-hidden>
      {inner}
    </svg>
  );
  if (bare) return <span title={title} className={clsx("inline-flex", className)}>{svg}</span>;
  return (
    <span
      title={title}
      className={clsx(
        "inline-flex shrink-0 items-center justify-center rounded-md bg-white ring-1 ring-black/5 shadow-sm",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {svg}
    </span>
  );
}

/** Kanalnavn til visning på valgt språk («Direktebooking» oversettes, merkenavn står som de er). */
export function useChannelName(): (channel: ChannelId) => string {
  const direct = shellText[useI18n().locale].channelDirect;
  return (channel) => (channel === "direct" ? direct : (titles[channel] ?? channel));
}
