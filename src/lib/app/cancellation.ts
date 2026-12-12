import { CANCELLATION_POLICIES, DEFAULT_POLICY_ID, refundFor, type CancellationPolicy, type CancellationPolicyId } from "@/lib/payments/policies";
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

/**
 * Refusjon ved avbestilling av en direktebooking etter avbestillingsregelen som gjelder for
 * bookingen (se src/lib/payments/policies.ts). Uten regel brukes standarden (moderat).
 * Brukes for visning i dialogen; selve refusjonen regnes ut på serveren.
 */
export function cancellationRefund(opts: { paid: number; checkIn: Date; today: Date; policy?: CancellationPolicy | CancellationPolicyId | null }) {
  const policy = typeof opts.policy === "string" ? CANCELLATION_POLICIES[opts.policy] : opts.policy;
  return refundFor(policy ?? CANCELLATION_POLICIES[DEFAULT_POLICY_ID], { paid: opts.paid, checkIn: opts.checkIn, today: opts.today });
}
