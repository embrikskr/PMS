/**
 * Forlatte betalingsforsøk: en gjest startet en direktebooking, men betalte aldri, så holdet
 * ble frigitt automatisk (avbestilt med fast grunn fra src/lib/booking). De er ikke ekte
 * avbestillinger og skal ikke fylle bookinglisten eller telle i statistikk.
 */
import type { Booking } from "./types";

/** Grunnene bookinglaget setter når et ubetalt hold frigis (holds.ts og hooks.ts). */
export const UNPAID_HOLD_REASONS = ["Betalingen ble ikke fullført i tide", "Betalingen ble avbrutt"] as const;

export function isAbandonedHold(b: Pick<Booking, "status" | "paid" | "cancelReason">): boolean {
  if (b.status !== "avbestilt" || b.paid > 0) return false;
  const reason = (b.cancelReason ?? "").trim();
  return UNPAID_HOLD_REASONS.some((r) => reason === r);
}

/** Bookingene uten forlatte betalingsforsøk. */
export function withoutAbandonedHolds<T extends Pick<Booking, "status" | "paid" | "cancelReason">>(bookings: T[]): T[] {
  return bookings.filter((b) => !isAbandonedHold(b));
}
