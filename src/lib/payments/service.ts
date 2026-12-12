/**
 * Forretningslogikk for gjestebetalinger. API-ruter, webhooks og sider kaller bare dette.
 */
import { buildCreditNote, buildInvoiceFromPayment } from "@/lib/billing/invoice";
import { lodgingTaxRulesFor } from "@/lib/billing/levy-rules";
import { applicationFeeFor, directBookingFeeBps } from "@/lib/billing/plans";
import { quoteStay, type Country, type StayLineInput, type StayQuote } from "@/lib/billing/tax";
import { isGuestLang } from "@/lib/guest-lang";
import { reportError } from "@/lib/observability";
import { isDemoMode } from "./config";
import { cancelDepositForPayment, scheduleDepositForPayment } from "./deposits";
import { getCancellationPolicy } from "./policy-store";
import { PROVIDERS, checkoutOptions, type CheckoutChoice, type ProviderSnapshot } from "./providers";
import { sendPaymentReceipt } from "./receipt";
import { policyRefundForPayment, type PolicyRefund } from "./refunds";
import { getPaymentStore, newId } from "./store";
import type { CreatePaymentRequestInput, Invoice, Payment, ProviderId } from "./types";

export class PaymentError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/** Kalles hver gang en betaling endrer status. Bookingmodulen kan registrere seg her. */
type PaymentListener = (p: Payment, previous: Payment["status"]) => void | Promise<void>;
const listeners: PaymentListener[] = [];
export function onPaymentChanged(fn: PaymentListener) {
  listeners.push(fn);
}

/** Leverandøren for en betaling. I demomodus (ingen nøkler) simuleres alt, også for demodata. */
function resolveProvider(payment: Payment) {
  if (isDemoMode() || !payment.provider) return PROVIDERS.demo;
  return PROVIDERS[payment.provider];
}

const FINAL: Payment["status"][] = ["paid", "partially_refunded", "refunded", "cancelled", "expired"];

/** Pris med mva og besøksbidrag etter organisasjonens oppsett, med valgfri overstyring per eiendom. */
export async function buildQuote(
  organizationId: string,
  propertyId: string | null,
  overrides: { country?: Country; municipalityCode?: string | null } | undefined,
  checkIn: string,
  nights: number,
  lines: StayLineInput[],
): Promise<StayQuote> {
  const [tax, lodgingTaxRules] = await Promise.all([getPaymentStore().getTaxSettings(organizationId, propertyId), lodgingTaxRulesFor(organizationId, checkIn)]);
  return quoteStay({
    lodgingTaxRules,
    country: overrides?.country ?? tax.country,
    checkIn,
    nights,
    vatRegistered: tax.vatRegistered,
    pricesIncludeVat: tax.pricesIncludeVat,
    municipalityCode: overrides && "municipalityCode" in overrides ? (overrides.municipalityCode ?? null) : tax.municipalityCode,
    lines,
  });
}

/** Holder bookingen i synk med betalingen (bekreft ved betalt, frigi ved utløpt/avbrutt). */
async function notifyBooking(p: Payment) {
  if (!p.bookingId) return;
  const { syncBookingWithPayment } = await import("@/lib/booking/hooks");
  await syncBookingWithPayment(p);
}

export async function createPaymentRequest(input: CreatePaymentRequestInput): Promise<Payment> {
  const store = getPaymentStore();
  // Skadedekning: gebyret legges til som egen linje hvis bookingsiden ikke alt har gjort det.
  const prot = input.damageProtection ?? null;
  const lines = [...input.lines];
  for (const extra of prot?.lines ?? []) {
    if (!lines.some((l) => l.kind === extra.kind)) lines.push(extra);
  }
  // Depositum uten avtalt reservasjon (ingen `deposit` i damageProtection) skal ikke vises som lovet.
  const deposit = prot?.deposit && prot.deposit.amount > 0 ? prot.deposit : null;
  const quote = await buildQuote(
    input.organizationId,
    input.propertyId ?? null,
    input.taxOverrides,
    input.stay.checkIn,
    input.stay.nights,
    deposit ? lines : lines.filter((l) => l.kind !== "deposit"),
  );
  if (quote.grossTotal <= 0) throw new PaymentError("Beløpet må være større enn null");
  const damageFee = quote.lines.filter((l) => l.kind === "damage_fee").reduce((s, l) => s + l.gross, 0);

  const sub = await store.getSubscription(input.organizationId);
  const feeBps = directBookingFeeBps(sub.plan, sub.directBookingFeeBps);
  const policy = await getCancellationPolicy(input.organizationId, input.propertyId ?? null);
  const now = new Date();
  const payment: Payment = {
    id: newId(),
    organizationId: input.organizationId,
    bookingId: input.bookingId ?? null,
    propertyId: input.propertyId ?? null,
    provider: null,
    status: "requires_payment",
    currency: quote.currency,
    amount: quote.grossTotal,
    authorizedAmount: 0,
    capturedAmount: 0,
    refundedAmount: 0,
    applicationFee: applicationFeeFor(quote.grossTotal, feeBps),
    description: input.description ?? `${input.stay.propertyName}, ${input.stay.nights} netter`,
    guest: input.guest,
    stay: input.stay,
    quote,
    providerReference: null,
    providerPaymentId: null,
    redirectUrl: null,
    expiresAt: new Date(now.getTime() + (input.expiresInHours ?? 72) * 36e5).toISOString(),
    paidAt: null,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    cancellationPolicyId: policy.id,
    protection: damageFee > 0 || deposit ? { damageFee, deposit } : null,
    guestLang: isGuestLang(input.guestLang) ? input.guestLang : null,
    sendReceipt: input.sendReceipt !== false,
    receiptSentAt: null,
    stripeCustomerId: null,
    stripePaymentMethodId: null,
  };
  return store.savePayment(payment);
}

/**
 * Betalinger knyttet til en booking som ikke er betalt innen fristen, markeres som utløpt slik at
 * datoene frigis. Kalles før ledighet sjekkes (og bør også kjøres av en cron-jobb).
 */
export async function expireStaleHolds(organizationId: string): Promise<number> {
  const store = getPaymentStore();
  const now = Date.now();
  let n = 0;
  for (const p of await store.listPayments(organizationId)) {
    if (!p.bookingId || !p.expiresAt) continue;
    // Gjesten kan stå midt i Vipps/kortbetalingen: gi 15 minutter ekstra før vi frigir.
    const grace = p.status === "pending" ? 15 * 60_000 : 0;
    if (Date.parse(p.expiresAt) + grace >= now) continue;
    if (p.status !== "requires_payment" && p.status !== "pending") continue;
    await notifyBooking(await store.savePayment({ ...p, status: "expired" }));
    n++;
  }
  return n;
}

/** Cron: samme som expireStaleHolds, men for alle organisasjoner. */
export async function expireAllStaleHolds(): Promise<number> {
  const store = getPaymentStore();
  const now = Date.now();
  let n = 0;
  for (const p of await store.listStalePayments(new Date(now).toISOString())) {
    const grace = p.status === "pending" ? 15 * 60_000 : 0;
    if (!p.expiresAt || Date.parse(p.expiresAt) + grace >= now) continue;
    try {
      await notifyBooking(await store.savePayment({ ...p, status: "expired" }));
      n++;
    } catch (err) {
      await reportError(err, { area: "payments", step: "expire", paymentId: p.id });
    }
  }
  return n;
}

/**
 * Direktebookinger kan bare betales mens vertens nettside er publisert. Betalingslenker verten
 * selv har laget (uten reservasjon fra bookingsiden) berøres ikke.
 */
export async function directBookingOpen(payment: Pick<Payment, "bookingId">): Promise<boolean> {
  if (!payment.bookingId) return true;
  const { getHoldStore } = await import("@/lib/booking/hold-store");
  const hold = await getHoldStore().get(payment.bookingId);
  if (!hold) return true;
  const { sitePublished } = await import("@/lib/booking/service");
  return sitePublished(hold.siteSlug);
}

export async function startCheckout(paymentId: string, choice: CheckoutChoice): Promise<{ redirectUrl: string }> {
  const store = getPaymentStore();
  const payment = await store.getPayment(paymentId);
  if (!payment) throw new PaymentError("Fant ikke betalingen", 404);
  if (FINAL.includes(payment.status) || payment.status === "authorized")
    throw new PaymentError("Denne betalingen er allerede fullført eller lukket", 409);
  if (payment.expiresAt && payment.expiresAt < new Date().toISOString()) {
    await notifyBooking(await store.savePayment({ ...payment, status: "expired" }));
    throw new PaymentError("Betalingslenken har utløpt", 410);
  }
  if (!(await directBookingOpen(payment))) throw new PaymentError("Bookingsiden er ikke åpen for betaling", 410);
  const account = await store.getAccount(payment.organizationId);
  const option = checkoutOptions(account, payment.currency).find((o) => o.choice === choice);
  if (!option) throw new PaymentError("Denne betalingsmåten er ikke tilgjengelig");

  const provider = PROVIDERS[option.provider];
  const attempt = (await store.listEvents(payment.id)).filter((e) => e.type === "checkout.started").length + 1;
  const res = await provider.start(payment, account, attempt);
  await store.recordEvent({
    paymentId: payment.id,
    provider: provider.id,
    type: "checkout.started",
    externalId: `${payment.id}:start:${attempt}`,
    payload: { choice, providerReference: res.providerReference },
  });
  await store.savePayment({
    ...payment,
    provider: provider.id,
    status: "pending",
    providerReference: res.providerReference,
    providerPaymentId: res.providerPaymentId ?? null,
    redirectUrl: res.redirectUrl,
    // Demo-valget huskes slik at demosiden kan vise riktig merke.
    description: payment.description,
  });
  return { redirectUrl: option.provider === "demo" ? `${res.redirectUrl}?via=${choice}` : res.redirectUrl };
}

/** Oppdaterer betalingen ut fra leverandørens status. Trekker automatisk når beløpet er reservert. */
export async function applySnapshot(payment: Payment, snap: ProviderSnapshot): Promise<Payment> {
  const store = getPaymentStore();
  // Pengene er trukket: et eldre eller forsinket svar uten trekk skal aldri åpne betalingen igjen.
  if (payment.capturedAmount > 0 && snap.capturedAmount < payment.capturedAmount) return payment;
  const account = await store.getAccount(payment.organizationId);
  const provider = resolveProvider(payment);

  let next: Payment = {
    ...payment,
    status: snap.status,
    authorizedAmount: snap.authorizedAmount,
    capturedAmount: snap.capturedAmount,
    refundedAmount: Math.max(payment.refundedAmount, snap.refundedAmount),
    providerPaymentId: snap.providerPaymentId ?? payment.providerPaymentId,
    stripeCustomerId: snap.customerId ?? payment.stripeCustomerId ?? null,
    stripePaymentMethodId: snap.paymentMethodId ?? payment.stripePaymentMethodId ?? null,
  };

  // Et mislykket forsøk (gjesten avbrøt i Vipps, kortet ble avvist, Checkout utløp) lukker ikke
  // betalingslenken: gjesten kan prøve igjen til lenken selv utløper eller verten avbryter.
  if (["cancelled", "expired", "failed"].includes(next.status) && next.capturedAmount === 0 && payment.status !== "cancelled") {
    const linkExpired = payment.expiresAt !== null && payment.expiresAt < new Date().toISOString();
    next = { ...next, status: linkExpired ? "expired" : "requires_payment" };
  }

  // Booking er en tjeneste som bekreftes ved betaling, så vi trekker reservasjonen med en gang.
  if (next.status === "authorized" && next.capturedAmount === 0) {
    const captured = await provider.capture(next, account, next.authorizedAmount || next.amount);
    next = {
      ...next,
      status: captured.status,
      authorizedAmount: captured.authorizedAmount,
      capturedAmount: captured.capturedAmount,
      providerPaymentId: captured.providerPaymentId ?? next.providerPaymentId,
      stripeCustomerId: captured.customerId ?? next.stripeCustomerId ?? null,
      stripePaymentMethodId: captured.paymentMethodId ?? next.stripePaymentMethodId ?? null,
    };
  }

  if (next.status === "paid" && !payment.paidAt) next.paidAt = new Date().toISOString();
  const saved = await store.savePayment(next);

  const justPaid = saved.status === "paid" && payment.status !== "paid" && payment.capturedAmount === 0;
  if (justPaid) {
    await issueReceipt(saved);
    if (saved.protection?.deposit) {
      // Feil her skal ikke velte betalingen: bookingen er betalt uansett.
      await scheduleDepositForPayment(saved).catch((err) => reportError(err, { area: "payments", step: "deposit.schedule", paymentId: saved.id }));
    }
  }
  if (saved.status !== payment.status) {
    await notifyBooking(saved);
    for (const fn of listeners) await fn(saved, payment.status);
  }
  // Kvittering på e-post (høyst én gang, kaster aldri). Etter bookingsynken, så bekreftelsen kommer først.
  if (justPaid) await sendPaymentReceipt(saved);
  return saved;
}

export async function syncPayment(paymentId: string): Promise<Payment> {
  const store = getPaymentStore();
  const payment = await store.getPayment(paymentId);
  if (!payment) throw new PaymentError("Fant ikke betalingen", 404);
  if (!payment.provider || !payment.providerReference) return payment;
  const account = await store.getAccount(payment.organizationId);
  const snap = await resolveProvider(payment).fetch(payment, account);
  return applySnapshot(payment, snap);
}

/** Demo: simulerer at gjesten godkjenner eller avbryter. */
export async function completeDemoPayment(paymentId: string, approve: boolean): Promise<Payment> {
  const store = getPaymentStore();
  const payment = await store.getPayment(paymentId);
  if (!payment || payment.provider !== "demo") throw new PaymentError("Ikke en demobetaling", 400);
  if (payment.status !== "pending") return payment;
  await store.recordEvent({
    paymentId,
    provider: "demo",
    type: approve ? "demo.authorized" : "demo.aborted",
    externalId: `${paymentId}:demo:${Date.now()}`,
    payload: {},
  });
  return applySnapshot(payment, {
    status: approve ? "authorized" : "cancelled",
    authorizedAmount: approve ? payment.amount : 0,
    capturedAmount: 0,
    refundedAmount: 0,
  });
}

async function issueReceipt(payment: Payment): Promise<Invoice> {
  const store = getPaymentStore();
  const existing = (await store.listInvoices(payment.organizationId)).find(
    (i) => i.paymentId === payment.id && i.kind !== "credit_note",
  );
  if (existing) return existing;
  const [account, tax] = await Promise.all([
    store.getAccount(payment.organizationId),
    store.getTaxSettings(payment.organizationId, payment.propertyId),
  ]);
  const number = await store.nextInvoiceNumber(payment.organizationId, "invoice");
  const invoice = buildInvoiceFromPayment({ id: newId(), number, kind: "receipt", payment, account, tax });
  try {
    return await store.saveInvoice(invoice);
  } catch (err) {
    // Webhook og kvitteringsside kan komme samtidig: databasen tillater bare én kvittering per betaling.
    const other = (await store.listInvoices(payment.organizationId)).find((i) => i.paymentId === payment.id && i.kind !== "credit_note");
    if (other) return other;
    throw err;
  }
}

export async function getOrCreateInvoiceForPayment(paymentId: string): Promise<Invoice> {
  const store = getPaymentStore();
  const payment = await store.getPayment(paymentId);
  if (!payment) throw new PaymentError("Fant ikke betalingen", 404);
  if (!payment.capturedAmount) throw new PaymentError("Betalingen er ikke gjennomført ennå", 409);
  return issueReceipt(payment);
}

/**
 * Refunderer `amount` øre og lager kreditnota. `syncBooking: false` brukes ved avbestilling: da er
 * bookingen allerede avbestilt av verten og skal ikke bekreftes på nytt av bookingsynken.
 */
export async function refundPayment(paymentId: string, amount: number, reason: string, opts: { syncBooking?: boolean } = {}) {
  const store = getPaymentStore();
  const payment = await store.getPayment(paymentId);
  if (!payment) throw new PaymentError("Fant ikke betalingen", 404);
  const refundable = payment.capturedAmount - payment.refundedAmount;
  if (!Number.isInteger(amount) || amount <= 0) throw new PaymentError("Ugyldig beløp");
  if (amount > refundable) throw new PaymentError("Beløpet er høyere enn det som kan refunderes");
  const account = await store.getAccount(payment.organizationId);
  const provider = resolveProvider(payment);

  const { providerRefundId } = await provider.refund(payment, account, amount);

  const original = await issueReceipt(payment);
  const creditNumber = await store.nextInvoiceNumber(payment.organizationId, "credit_note");
  const credit = await store.saveInvoice(
    buildCreditNote({ id: newId(), number: creditNumber, original, payment, refundAmount: amount, reason }),
  );
  const refund = await store.saveRefund({
    id: newId(),
    paymentId,
    amount,
    reason,
    status: "succeeded",
    providerRefundId,
    creditNoteId: credit.id,
    createdAt: new Date().toISOString(),
  });
  const refundedAmount = payment.refundedAmount + amount;
  const updated = await store.savePayment({
    ...payment,
    refundedAmount,
    status: refundedAmount >= payment.capturedAmount ? "refunded" : "partially_refunded",
  });
  if (opts.syncBooking !== false) await notifyBooking(updated);
  for (const fn of listeners) await fn(updated, payment.status);
  if (updated.status === "refunded") {
    await cancelDepositForPayment(paymentId).catch((err) => reportError(err, { area: "payments", step: "deposit.cancel", paymentId }));
  }
  return { payment: updated, refund, creditNote: credit };
}

/** Hva avbestillingsregelen gir for betalingen i dag. Regelen fra kjøpet brukes hvis den er lagret. */
export async function previewPolicyRefund(payment: Payment, today?: Date): Promise<PolicyRefund> {
  const fallback = payment.cancellationPolicyId ? undefined : await getCancellationPolicy(payment.organizationId, payment.propertyId);
  return policyRefundForPayment(payment, today, fallback);
}

/**
 * Refusjon ved avbestilling. Beløpet regnes ut på serveren fra avbestillingsregelen.
 * `overrideAmount` (øre) er vertens eksplisitte valg om å refundere et annet beløp, f.eks. mer
 * enn regelen gir. Avlyser også et eventuelt depositum.
 */
export async function refundForCancellation(paymentId: string, opts: { reason?: string; overrideAmount?: number | null } = {}) {
  const store = getPaymentStore();
  const payment = await store.getPayment(paymentId);
  if (!payment) throw new PaymentError("Fant ikke betalingen", 404);
  const preview = await previewPolicyRefund(payment);
  const override = opts.overrideAmount;
  if (override != null && (!Number.isInteger(override) || override < 0 || override > preview.maxRefundable))
    throw new PaymentError("Beløpet er høyere enn det som kan refunderes");
  const amount = override ?? preview.amount;
  await cancelDepositForPayment(paymentId).catch((err) => reportError(err, { area: "payments", step: "deposit.cancel", paymentId }));
  if (amount <= 0) return { payment, refund: null, creditNote: null, preview, amount: 0 };
  const reason = opts.reason?.trim() || `Avbestilling (${preview.policy.name.toLowerCase()}, ${override != null && override !== preview.amount ? "beløp satt av utleier" : `${preview.pct} %`})`;
  const res = await refundPayment(paymentId, amount, reason, { syncBooking: false });
  return { ...res, preview, amount };
}

export async function cancelPayment(paymentId: string) {
  const store = getPaymentStore();
  const payment = await store.getPayment(paymentId);
  if (!payment) throw new PaymentError("Fant ikke betalingen", 404);
  if (payment.capturedAmount > 0) throw new PaymentError("Betalingen er trukket. Bruk refusjon i stedet.", 409);
  if (payment.provider && payment.providerReference) {
    const account = await store.getAccount(payment.organizationId);
    await resolveProvider(payment).cancel(payment, account);
  }
  const saved = await store.savePayment({ ...payment, status: "cancelled" });
  await notifyBooking(saved);
  return saved;
}

export function providerFor(id: ProviderId) {
  return PROVIDERS[id];
}
