/**
 * Livsløpet til en midlertidig reservasjon: utløp, opprydding og bekreftelse ved betaling.
 * Reglene er de samme i minnet (demo) og mot databasen:
 *  - et hold varer HOLD_MINUTES og blokkerer bare så lenge det ikke er utløpt
 *  - utløpte, ubetalte hold avbestilles (cron + før hver ledighetssjekk)
 *  - betaling etter utløp bekreftes bare hvis datoene fortsatt er ledige, ellers må beløpet refunderes
 */
import { reportError } from "@/lib/observability";
import { eachNight } from "./dates";
import { getHoldStore, type HoldRecord } from "./hold-store";
import { getBookingRepo } from "./index";

/** Én om gangen per enhet i denne prosessen (databasen har i tillegg sin egen lås). */
const g = globalThis as unknown as { __bookingLocks?: Map<string, Promise<unknown>> };
const locks = (g.__bookingLocks ??= new Map());

export async function withListingLock<T>(listingId: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(listingId) ?? Promise.resolve();
  const run = prev.catch(() => {}).then(fn);
  const tail = run.catch(() => {});
  locks.set(listingId, tail);
  try {
    return await run;
  } finally {
    if (locks.get(listingId) === tail) locks.delete(listingId);
  }
}

const LATE_RETRY_MS = process.env.NODE_ENV === "test" ? 5 : 800;
/** Står gjesten midt i betalingen når fristen går ut, venter vi litt til før datoene frigis. */
export const PAYING_GRACE_MINUTES = 15;

async function stillPaying(h: HoldRecord, now: Date): Promise<boolean> {
  if (!h.paymentId || now.getTime() > Date.parse(h.expiresAt) + PAYING_GRACE_MINUTES * 60_000) return false;
  try {
    const { getPaymentStore } = await import("@/lib/payments/store");
    const p = await getPaymentStore().getPayment(h.paymentId);
    return p?.status === "pending" || p?.status === "authorized";
  } catch {
    return false;
  }
}

/** Utløpte, ubetalte hold som kan frigis nå (ikke de der gjesten står i betalingen). */
export async function listReleasableHolds(now = new Date(), listingId?: string): Promise<HoldRecord[]> {
  const out: HoldRecord[] = [];
  for (const h of await getHoldStore().listExpired(now, listingId)) if (!(await stillPaying(h, now))) out.push(h);
  return out;
}

const EXPIRED_REASON = "Betalingen ble ikke fullført i tide";

/** Avbestiller utløpte, ubetalte hold slik at datoene blir ledige. Trygg å kalle ofte. */
export async function releaseExpiredHolds(listingId?: string, now = new Date(), opts: { locked?: boolean } = {}): Promise<number> {
  const store = getHoldStore();
  let expired: HoldRecord[];
  try {
    expired = await listReleasableHolds(now, listingId);
  } catch (err) {
    await reportError(err, { area: "booking", step: "list-expired-holds" });
    return 0;
  }
  let n = 0;
  for (const h of expired) {
    try {
      // Bare den som vinner statusbyttet avbestiller, så en betaling som kommer samtidig ikke kolliderer.
      const release = async () => {
        if (!(await store.transition(h.bookingId, ["active"], "expired"))) return false;
        await getBookingRepo().releaseBooking(h.bookingId, EXPIRED_REASON);
        return true;
      };
      // opts.locked: kalleren holder allerede låsen for enheten.
      if (await (opts.locked && h.listingId === listingId ? release() : withListingLock(h.listingId, release))) n++;
    } catch (err) {
      await reportError(err, { area: "booking", step: "release-expired-hold", bookingId: h.bookingId });
    }
  }
  return n;
}

/** Frigir et hold når betalingen ble avbrutt eller utløp hos betalingsleverandøren. */
export async function releaseHold(bookingId: string, reason: string): Promise<void> {
  const store = getHoldStore();
  const h = await store.get(bookingId);
  if (h && !(await store.transition(bookingId, ["active"], "released"))) return; // allerede bekreftet eller ryddet
  await getBookingRepo().releaseBooking(bookingId, reason);
}

export type ConfirmOutcome = "confirmed" | "already_confirmed" | "late_confirmed" | "refund_needed" | "no_hold";

/**
 * Betalingen er bekreftet. Gjør holdet om til en bekreftet booking.
 * Kom betalingen etter at holdet utløp, bekreftes den bare hvis nettene fortsatt er ledige.
 */
export async function confirmHold(bookingId: string, paidMinor: number): Promise<{ outcome: ConfirmOutcome; hold: HoldRecord | null }> {
  const store = getHoldStore();
  const repo = getBookingRepo();
  const h = await store.get(bookingId);
  if (!h) {
    // Booking laget før hold-tabellen fantes: gammel oppførsel.
    await repo.confirmBooking(bookingId, paidMinor);
    return { outcome: "no_hold", hold: null };
  }
  if (h.status === "confirmed") {
    if (h.paid !== paidMinor) {
      await store.update(bookingId, { paid: paidMinor });
      await repo.confirmBooking(bookingId, paidMinor);
    }
    return { outcome: "already_confirmed", hold: { ...h, paid: paidMinor } };
  }
  if (h.status === "refund_needed") return { outcome: "refund_needed", hold: h };

  return withListingLock(h.listingId, async () => {
    // Holdet står fortsatt (ev. utløpt, men ikke ryddet): bookingen holder datoene, bare bekreft.
    if (await store.transition(bookingId, ["active"], "confirmed")) {
      await repo.confirmBooking(bookingId, paidMinor);
      await store.update(bookingId, { paid: paidMinor });
      return { outcome: "confirmed" as const, hold: { ...h, status: "confirmed" as const, paid: paidMinor } };
    }
    // Holdet var utløpt og datoene frigitt før betalingen kom.
    const nights = new Set(eachNight(h.checkIn, h.checkOut));
    const isFree = async () => !(await repo.getBlockedNights(h.listingId, h.checkIn, h.checkOut)).some((n) => nights.has(n));
    let free = await isFree();
    if (!free) {
      // En annen prosess kan være midt i å frigi akkurat dette holdet: vent litt og se én gang til.
      await new Promise((r) => setTimeout(r, LATE_RETRY_MS));
      free = await isFree();
    }
    if (free) {
      try {
        // Databasen avviser atomisk hvis noen andre rakk å ta datoene i mellomtiden.
        await repo.confirmBooking(bookingId, paidMinor);
      } catch {
        free = false;
      }
    }
    if (free && (await store.transition(bookingId, ["expired", "released"], "confirmed"))) {
      await store.update(bookingId, { paid: paidMinor });
      return { outcome: "late_confirmed" as const, hold: { ...h, status: "confirmed" as const, paid: paidMinor } };
    }
    await store.transition(bookingId, ["expired", "released"], "refund_needed");
    await store.update(bookingId, { paid: paidMinor });
    return { outcome: "refund_needed" as const, hold: { ...h, status: "refund_needed" as const, paid: paidMinor } };
  });
}
