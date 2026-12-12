import type { ChannelId } from "./types";

/**
 * Kanalbookinger (Airbnb, Booking.com, Vrbo, Expedia) eies av kanalen: endring og
 * avbestilling må gjøres der, og endringen synkes tilbake hit. Direkte og Google
 * (går via egen bookingside) håndterer vi selv.
 */
export const CHANNEL_EXTRANET: Partial<Record<ChannelId, string>> = {
  airbnb: "https://www.airbnb.com/hosting/reservations",
  booking: "https://admin.booking.com/",
  vrbo: "https://www.vrbo.com/supply/login",
  expedia: "https://apps.expediapartnercentral.com/",
};

export function isChannelManaged(channel: ChannelId): boolean {
  return channel in CHANNEL_EXTRANET;
}

/** Standard avbestillingsvilkår for direktebookinger (moderat). */
export const DIRECT_POLICY = {
  name: "Moderat",
  fullDays: 14,
  halfDays: 7,
  text: "Full refusjon frem til 14 dager før innsjekk. 50 % refusjon 7–13 dager før. Ingen refusjon de siste 7 dagene.",
};

export function cancellationRefund(opts: { paid: number; checkIn: Date; today: Date }) {
  const days = Math.floor((startOfDay(opts.checkIn) - startOfDay(opts.today)) / 86_400_000);
  const pct = days >= DIRECT_POLICY.fullDays ? 100 : days >= DIRECT_POLICY.halfDays ? 50 : 0;
  return { daysBefore: days, pct, amount: Math.round((opts.paid * pct) / 100) };
}

function startOfDay(d: Date) {
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
}
