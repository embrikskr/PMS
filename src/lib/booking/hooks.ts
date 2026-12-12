import type { Payment } from "@/lib/payments/types";
import { alertRefundNeeded, sendConfirmationEmails } from "./emails";
import { confirmHold, releaseHold } from "./holds";

/**
 * Kalles av betalingstjenesten når en betaling knyttet til en booking endrer status (også fra webhooks,
 * og gjerne flere ganger for samme hendelse). Betalt: holdet blir en bekreftet booking og gjesten får
 * bekreftelse. Utløpt/avbrutt: datoene frigis. Betaling etter utløp: se confirmHold.
 */
export async function syncBookingWithPayment(p: Payment) {
  if (!p.bookingId) return;
  const net = p.capturedAmount - p.refundedAmount;
  if (p.status === "paid" || p.status === "partially_refunded") {
    const { outcome, hold } = await confirmHold(p.bookingId, net);
    if (!hold) return;
    if (outcome === "refund_needed") await alertRefundNeeded(hold, p.id);
    else await sendConfirmationEmails(hold);
  } else if (p.status === "expired" || p.status === "cancelled") {
    await releaseHold(p.bookingId, p.status === "expired" ? "Betalingen ble ikke fullført i tide" : "Betalingen ble avbrutt");
  }
  // refunded: bookingen avbestilles i PMS-et av verten; vi lar status stå.
}
