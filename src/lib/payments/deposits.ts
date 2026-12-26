/**
 * Depositum som reservasjon på gjestens kort (ikke et trekk). Kortet lagres ved bookingen
 * (Stripe Checkout med setup_future_usage), og reservasjonen legges nær innsjekk fordi
 * kortreservasjoner normalt bare varer ca. 7 dager:
 *
 *   scheduled → held → released            (frigitt automatisk X dager etter utsjekk)
 *                    → captured            (verten trakk helt eller delvis, med begrunnelse)
 *             → failed                     (kortet ble avvist: verten ser det og kan prøve igjen)
 *             → cancelled                  (bookingen ble avbestilt før reservasjonen ble lagt)
 *
 * Cron (/api/payments/cron) kaller processDepositHolds() daglig. Uten Stripe-nøkkel simuleres alt.
 */
import { reportError } from "@/lib/observability";
import { stripeConfig } from "./config";
import { getStripe, stripeCurrency } from "./stripe";
import { getPaymentStore, newId } from "./store";
import type { DepositHold, Payment, PaymentAccount } from "./types";

export class DepositError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/** En reservasjon fornyes når den er så mange dager gammel (før kortutstederen slipper den). */
export const HOLD_REFRESH_AFTER_DAYS = 6;

export interface DepositProvider {
  /** Legger reservasjonen på det lagrede kortet. Kaster med lesbar melding hvis kortet avvises. */
  place(hold: DepositHold, account: PaymentAccount, attempt: string): Promise<{ paymentIntentId: string }>;
  release(hold: DepositHold): Promise<void>;
  /** Trekker `amount` øre av reservasjonen; resten frigis. */
  capture(hold: DepositHold, amount: number): Promise<void>;
  /** Siste frist for å trekke reservasjonen (forlenget autorisasjon), eller null hvis ukjent / vanlig 7 dager. */
  captureBefore?(hold: DepositHold): Promise<Date | null>;
}

/**
 * Forlenget kortreservasjon (opptil 30 dager for overnatting) hos Stripe. Krever at Stripe-kontoen
 * har det tilgjengelig (IC+-prising), så det er av til det er bekreftet: STRIPE_EXTENDED_AUTH=1.
 * Uten det fornyes reservasjonen hver 6. dag for lange opphold (se processDepositHolds).
 */
export const extendedAuthEnabled = () => process.env.STRIPE_EXTENDED_AUTH === "1";

export const stripeDepositProvider: DepositProvider = {
  async place(hold, account, attempt) {
    if (!hold.stripeCustomerId || !hold.stripePaymentMethodId) throw new DepositError("Kortet ble ikke lagret ved bookingen, så depositum kan ikke reserveres.", 409);
    const useConnect = Boolean(account.stripeAccountId && account.stripeChargesEnabled);
    const pi = await getStripe().paymentIntents.create(
      {
        amount: hold.amount,
        currency: stripeCurrency(hold.currency),
        customer: hold.stripeCustomerId,
        payment_method: hold.stripePaymentMethodId,
        off_session: true,
        confirm: true,
        capture_method: "manual",
        ...(extendedAuthEnabled() ? { payment_method_options: { card: { request_extended_authorization: "if_available" as const } } } : {}),
        description: `Depositum ${hold.propertyName}`,
        metadata: { fjordly_deposit_hold_id: hold.id, organization_id: hold.organizationId },
        // Trekkes depositumet, går pengene til verten som ved vanlig betaling. Ingen plattformgebyr.
        ...(useConnect ? { transfer_data: { destination: account.stripeAccountId! }, on_behalf_of: account.stripeAccountId! } : {}),
      },
      { idempotencyKey: `deposit-${hold.id}-${attempt}` },
    );
    if (pi.status !== "requires_capture") {
      // F.eks. requires_action (banken krever godkjenning): kan ikke løses uten gjesten.
      await getStripe().paymentIntents.cancel(pi.id).catch(() => undefined);
      throw new DepositError("Banken godkjente ikke reservasjonen uten at gjesten bekrefter. Ta kontakt med gjesten.", 402);
    }
    return { paymentIntentId: pi.id };
  },
  async release(hold) {
    if (hold.stripePaymentIntentId) await getStripe().paymentIntents.cancel(hold.stripePaymentIntentId);
  },
  async capture(hold, amount) {
    if (!hold.stripePaymentIntentId) throw new DepositError("Reservasjonen mangler hos Stripe", 409);
    await getStripe().paymentIntents.capture(hold.stripePaymentIntentId, { amount_to_capture: amount }, { idempotencyKey: `deposit-capture-${hold.id}` });
  },
  async captureBefore(hold) {
    if (!hold.stripePaymentIntentId) return null;
    const pi = await getStripe().paymentIntents.retrieve(hold.stripePaymentIntentId, { expand: ["latest_charge"] });
    const card = typeof pi.latest_charge === "object" ? pi.latest_charge?.payment_method_details?.card : null;
    if (card?.extended_authorization?.status !== "enabled" || !card.capture_before) return null;
    return new Date(card.capture_before * 1000);
  },
};

export const demoDepositProvider: DepositProvider = {
  async place(hold, _account, attempt) {
    return { paymentIntentId: `pi_demo_${hold.id.slice(0, 8)}_${attempt}` };
  },
  async release() {},
  async capture() {},
};

function provider(): DepositProvider {
  return stripeConfig().enabled ? stripeDepositProvider : demoDepositProvider;
}

function shiftDay(iso: string, days: number): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function message(err: unknown): string {
  const e = err as { message?: string; code?: string; decline_code?: string };
  if (err instanceof DepositError) return err.message;
  if (e?.decline_code || e?.code === "card_declined") return "Kortet ble avvist av banken.";
  if (e?.code === "authentication_required") return "Banken krever at gjesten godkjenner reservasjonen.";
  return "Reservasjonen feilet hos kortleverandøren.";
}

/** Når en betaling med avtalt depositum er betalt: planlegg reservasjonen. Trygt å kalle flere ganger. */
export async function scheduleDepositForPayment(payment: Payment): Promise<DepositHold | null> {
  const dep = payment.protection?.deposit;
  if (!dep || dep.amount <= 0) return null;
  const store = getPaymentStore();
  const existing = await store.findDepositHoldByPayment(payment.id);
  if (existing) return existing;
  const nowIso = new Date().toISOString();
  return store.saveDepositHold({
    id: newId(),
    organizationId: payment.organizationId,
    paymentId: payment.id,
    bookingId: payment.bookingId,
    propertyId: payment.propertyId,
    status: "scheduled",
    currency: payment.currency,
    amount: dep.amount,
    capturedAmount: 0,
    captureReason: null,
    guestName: payment.guest.name,
    propertyName: payment.stay.propertyName,
    checkIn: payment.stay.checkIn,
    checkOut: payment.stay.checkOut,
    holdOn: shiftDay(payment.stay.checkIn, -dep.holdDaysBefore),
    releaseOn: shiftDay(payment.stay.checkOut, dep.releaseDaysAfter),
    heldAt: null,
    stripeCustomerId: payment.stripeCustomerId ?? null,
    stripePaymentMethodId: payment.stripePaymentMethodId ?? null,
    stripePaymentIntentId: null,
    lastError: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
}

async function load(id: string, organizationId?: string): Promise<DepositHold> {
  const hold = await getPaymentStore().getDepositHold(id);
  if (!hold || (organizationId && hold.organizationId !== organizationId)) throw new DepositError("Fant ikke depositumet", 404);
  return hold;
}

/** Legger reservasjonen på kortet nå (cron, eller verten trykker «Reserver nå»). */
export async function placeDepositHold(id: string, organizationId?: string): Promise<DepositHold> {
  const store = getPaymentStore();
  const hold = await load(id, organizationId);
  if (hold.status !== "scheduled" && hold.status !== "failed") throw new DepositError("Depositumet er allerede reservert eller avsluttet", 409);
  const account = await store.getAccount(hold.organizationId);
  try {
    const { paymentIntentId } = await provider().place(hold, account, String(Date.now()));
    return store.saveDepositHold({ ...hold, status: "held", heldAt: new Date().toISOString(), stripePaymentIntentId: paymentIntentId, lastError: null });
  } catch (err) {
    await reportError(err, { area: "payments", step: "deposit.place", holdId: hold.id });
    return store.saveDepositHold({ ...hold, status: "failed", lastError: message(err) });
  }
}

/** Frigir reservasjonen (eller avlyser en planlagt). */
export async function releaseDepositHold(id: string, organizationId?: string): Promise<DepositHold> {
  const store = getPaymentStore();
  const hold = await load(id, organizationId);
  if (hold.status === "scheduled" || hold.status === "failed") return store.saveDepositHold({ ...hold, status: "cancelled" });
  if (hold.status !== "held") throw new DepositError("Det er ingen aktiv reservasjon å frigi", 409);
  await provider().release(hold);
  return store.saveDepositHold({ ...hold, status: "released" });
}

/** Verten trekker hele eller deler av depositumet. Krever begrunnelse; resten frigis. */
export async function captureDepositHold(id: string, amount: number, reason: string, organizationId?: string): Promise<DepositHold> {
  const store = getPaymentStore();
  const hold = await load(id, organizationId);
  if (hold.status !== "held") throw new DepositError("Depositumet må være reservert på kortet før det kan trekkes", 409);
  if (!Number.isInteger(amount) || amount <= 0 || amount > hold.amount) throw new DepositError("Beløpet må være mellom 1 øre og hele depositumet");
  if (!reason.trim()) throw new DepositError("Skriv en begrunnelse. Den lagres sammen med trekket.");
  await provider().capture(hold, amount);
  return store.saveDepositHold({ ...hold, status: "captured", capturedAmount: amount, captureReason: reason.trim().slice(0, 500) });
}

/** Bookingen ble avbestilt: planlagt reservasjon avlyses, aktiv frigis. */
export async function cancelDepositForPayment(paymentId: string): Promise<void> {
  const hold = await getPaymentStore().findDepositHoldByPayment(paymentId);
  if (!hold) return;
  if (hold.status === "scheduled" || hold.status === "failed" || hold.status === "held") await releaseDepositHold(hold.id);
}

/**
 * Daglig jobb: legger planlagte reservasjoner når datoen er nådd, frigir etter fristen, og fornyer
 * reservasjoner som nærmer seg kortutstederens grense (lange opphold).
 */
export async function processDepositHolds(day: string = today()): Promise<{ placed: number; released: number; refreshed: number; failed: number }> {
  const store = getPaymentStore();
  const out = { placed: 0, released: 0, refreshed: 0, failed: 0 };
  for (const hold of await store.listOpenDepositHolds()) {
    try {
      if (hold.status === "scheduled") {
        if (hold.holdOn > day) continue;
        // Oppholdet er over uten at reservasjonen ble lagt: ikke legg den i etterkant.
        if (hold.checkOut < day) {
          await store.saveDepositHold({ ...hold, status: "cancelled" });
          continue;
        }
        const res = await placeDepositHold(hold.id);
        if (res.status === "held") out.placed++;
        else out.failed++;
      } else if (hold.status === "held") {
        if (hold.releaseOn <= day) {
          await releaseDepositHold(hold.id);
          out.released++;
        } else if (hold.heldAt && Date.parse(`${day}T12:00:00Z`) - Date.parse(hold.heldAt) >= HOLD_REFRESH_AFTER_DAYS * 86_400_000) {
          // Forlenget reservasjon som varer til etter frigivelsesdatoen: ingen fornyelse nødvendig.
          if (extendedAuthEnabled() && provider().captureBefore) {
            const until = await provider().captureBefore!(hold).catch(() => null);
            if (until && until.getTime() > Date.parse(`${hold.releaseOn}T23:59:59Z`)) continue;
          }
          // Ny reservasjon først, så slippes den gamle: kortet står aldri uten dekning.
          const account = await store.getAccount(hold.organizationId);
          const { paymentIntentId } = await provider().place(hold, account, `refresh-${day}`);
          await provider().release(hold).catch((err) => reportError(err, { area: "payments", step: "deposit.release-old", holdId: hold.id }));
          await store.saveDepositHold({ ...hold, heldAt: new Date().toISOString(), stripePaymentIntentId: paymentIntentId, lastError: null });
          out.refreshed++;
        }
      }
    } catch (err) {
      out.failed++;
      await reportError(err, { area: "payments", step: "deposit.cron", holdId: hold.id });
      await store.saveDepositHold({ ...hold, lastError: message(err) }).catch(() => undefined);
    }
  }
  return out;
}
