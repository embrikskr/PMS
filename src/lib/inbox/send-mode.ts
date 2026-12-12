/**
 * Hvordan et svar i innboksen faktisk blir sendt. Brukes både av UI-et (ærlig
 * tekst til verten) og av sendingen. Ren funksjon.
 *
 * - Direktebooking: e-post til gjesten. Vi har ingen e-postinnboks, så svar
 *   fra gjesten går til vertens egen e-post (Reply-To).
 * - Kanalbooking (Airbnb, Booking.com …): via kanalen når Channex er koblet
 *   til og samtalen har en kanaltråd. Ellers kan vi ikke sende, og verten må
 *   svare hos kanalen.
 */
export const OTA_CHANNELS = ["airbnb", "booking", "vrbo", "expedia"] as const;

export const CHANNEL_LABEL: Record<string, string> = {
  airbnb: "Airbnb",
  booking: "Booking.com",
  vrbo: "Vrbo",
  expedia: "Expedia",
  google: "Google",
  direct: "direktebooking",
};

/** Kanalenes egne sider for verter (samme som CHANNEL_EXTRANET i lib/app/cancellation.ts). */
export const CHANNEL_HOST_URL: Record<string, string> = {
  airbnb: "https://www.airbnb.com/hosting/reservations",
  booking: "https://admin.booking.com/",
  vrbo: "https://www.vrbo.com/supply/login",
  expedia: "https://apps.expediapartnercentral.com/",
};

export function isOtaChannel(channel: string | null | undefined): boolean {
  return (OTA_CHANNELS as readonly string[]).includes(channel ?? "");
}

export type SendMode =
  | { mode: "channel"; channel: string; label: string }
  | { mode: "email"; to: string; replyTo: string | null; note: string }
  // code + label lar dashbordet vise forklaringen på vertens språk (reason er norsk reserve).
  | { mode: "none"; code: "ical" | "no_email"; label?: string; reason: string; externalUrl?: string; externalLabel?: string };

export function describeSend(opts: {
  channel: string;
  /** Samtalen har en kanaltråd hos Channex (external_thread_id "cx:…"). */
  hasChannelThread: boolean;
  /** Channex-transporten er slått på. */
  channelSendingAvailable: boolean;
  guestEmail?: string | null;
  /** Vertens kontakt-e-post (dit svar fra gjesten går). */
  hostEmail?: string | null;
}): SendMode {
  if (isOtaChannel(opts.channel)) {
    const label = CHANNEL_LABEL[opts.channel] ?? opts.channel;
    if (opts.hasChannelThread && opts.channelSendingAvailable) return { mode: "channel", channel: opts.channel, label };
    return {
      mode: "none",
      code: "ical",
      label,
      reason: `Meldinger til ${label}-gjester kan ikke sendes herfra ennå, fordi kalenderen er koblet til med iCal. Svar gjesten i ${label}.`,
      externalUrl: CHANNEL_HOST_URL[opts.channel],
      externalLabel: `Svar i ${label}`,
    };
  }
  const email = opts.guestEmail?.trim();
  if (!email) return { mode: "none", code: "no_email", reason: "Gjesten har ingen e-postadresse, så meldingen kan ikke sendes herfra." };
  const replyTo = opts.hostEmail?.trim() || null;
  return {
    mode: "email",
    to: email,
    replyTo,
    note: replyTo
      ? `Sendes som e-post til gjesten. Svar fra gjesten kommer til e-posten din (${replyTo}), ikke hit.`
      : "Sendes som e-post til gjesten. Svar fra gjesten kommer til e-posten din, ikke hit.",
  };
}
