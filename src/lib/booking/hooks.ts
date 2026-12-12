import type { Payment } from "@/lib/payments/types";
import { getBookingRepo } from "./index";

/** Kalles av betalingstjenesten når en betaling knyttet til en booking endrer status. */
export async function syncBookingWithPayment(p: Payment) {
  if (!p.bookingId) return;
  const repo = getBookingRepo();
  const net = p.capturedAmount - p.refundedAmount;
  if (p.status === "paid" || p.status === "partially_refunded") {
    await repo.confirmBooking(p.bookingId, net);
  } else if (p.status === "expired" || p.status === "cancelled") {
    await repo.releaseBooking(p.bookingId, p.status === "expired" ? "Betalingen ble ikke fullført i tide" : "Betalingen ble avbrutt");
  }
  // refunded: bookingen avbestilles i PMS-et av verten; vi lar status stå.
}
