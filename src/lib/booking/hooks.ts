import { reportError } from "@/lib/observability";
import type { Payment } from "@/lib/payments/types";
import { alertRefundNeeded, sendConfirmationEmails, sendLateRefundEmails } from "./emails";
import { getHoldStore, type HoldRecord } from "./hold-store";
import { confirmHold, releaseHold } from "./holds";
import { getBookingRepo } from "./index";

/**
 * Kalles av betalingstjenesten når en betaling knyttet til en booking endrer status (også fra webhooks,
 * og gjerne flere ganger for samme hendelse).
 *  - betalt: holdet blir en bekreftet booking og gjesten får bekreftelse
 *  - betalt etter utløp og datoene er tatt: beløpet refunderes automatisk (se refundLatePayment)
 *  - delvis refundert: bare betalt beløp oppdateres. Bookingen bekreftes ALDRI på nytt av en
 *    refusjon (verten kan ha avbestilt den).
 *  - refundert: ingenting. Bookingen avbestilles i PMS-et av verten.
 *  - utløpt/avbrutt: datoene frigis
 */
export async function syncBookingWithPayment(p: Payment) {
  if (!p.bookingId) return;
  const net = p.capturedAmount - p.refundedAmount;
  if (p.status === "paid") {
    // Fullt refundert, men leverandøren melder «betalt» på nytt: ikke rør bookingen.
    if (net <= 0) return;
    const { outcome, hold } = await confirmHold(p.bookingId, net);
    if (!hold) return;
    if (outcome === "refund_needed") await refundLatePayment(hold, p);
    else await sendConfirmationEmails(hold);
  } else if (p.status === "partially_refunded") {
    await syncPaidAmount(p.bookingId, net);
  } else if (p.status === "expired" || p.status === "cancelled") {
    await releaseHold(p.bookingId, p.status === "expired" ? "Betalingen ble ikke fullført i tide" : "Betalingen ble avbrutt");
  }
}

/** Delvis refusjon: oppdater betalt beløp på holdet og bookingen uten å endre status. */
async function syncPaidAmount(bookingId: string, net: number) {
  const store = getHoldStore();
  const h = await store.get(bookingId);
  // Bare bookinger som faktisk ble bekreftet. Ukjent eller frigitt hold: la alt stå.
  if (!h || h.status !== "confirmed" || h.paid === net) return;
  await store.update(bookingId, { paid: net });
  try {
    await getBookingRepo().setPaidAmount(bookingId, net);
  } catch (err) {
    await reportError(err, { area: "booking", step: "sync-paid-amount", bookingId });
  }
}

const LATE_REFUND_REASON = "Betaling etter utløpt reservasjon: datoene var ikke lenger ledige";

/**
 * Betalingen kom etter at reservasjonen utløp, og datoene er tatt av noen andre. Gjesten skal ha
 * pengene tilbake uten at verten må gjøre noe: full refusjon via betalingstjenesten, og e-post til
 * gjest og vert. Idempotent: bare den første som tar flagget på holdet refunderer, og beløpet
 * regnes fra det som faktisk står igjen på betalingen. Feiler refusjonen, står holdet som
 * `refund_needed`, feilen varsles og verten får beskjed om å refundere selv.
 */
export async function refundLatePayment(hold: HoldRecord, p: Payment): Promise<"refunded" | "manual" | "skipped"> {
  const store = getHoldStore();
  if (!(await store.claim(hold.bookingId, "refundAlertAt"))) return "skipped";
  try {
    const { getPaymentStore } = await import("@/lib/payments/store");
    const fresh = (await getPaymentStore().getPayment(p.id)) ?? p;
    const remaining = fresh.capturedAmount - fresh.refundedAmount;
    if (remaining > 0) {
      const { refundPayment } = await import("@/lib/payments/service");
      // syncBooking: false, ellers kaller refusjonen oss tilbake.
      await refundPayment(fresh.id, remaining, LATE_REFUND_REASON, { syncBooking: false });
    }
    // Refundert: saken er avsluttet, og holdet er ikke lenger noe verten må gjøre noe med.
    await store.transition(hold.bookingId, ["refund_needed"], "released");
    await store.update(hold.bookingId, { paid: 0 });
    await sendLateRefundEmails(hold, remaining > 0 ? remaining : hold.paid);
    return "refunded";
  } catch (err) {
    await reportError(err, { area: "booking", step: "late-payment-refund", bookingId: hold.bookingId, paymentId: p.id });
    // Flagget beholdes (ingen automatiske nye forsøk, så vi aldri refunderer to ganger). Verten varsles.
    await alertRefundNeeded(hold, p.id, { claimed: true });
    return "manual";
  }
}
