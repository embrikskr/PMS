/**
 * Felles grensesnitt mot betalingsleverandørene. Rutene og webhookene snakker bare med dette,
 * så det er enkelt å legge til Swish senere.
 */
import type Stripe from "stripe";
import { MOBILE_PAYMENTS_ENABLED } from "./flags";
import { appUrl, simulatedPaymentsAllowed, stripeConfig, vippsConfig } from "./config";
import { STRIPE_LOCALE, formatGuestDate, payT } from "./i18n";
import { getStripe, stripeCurrency } from "./stripe";
import { SwishClient, swishConfig, swishInstructionId, type SwishPaymentRequest } from "./swish";
import { VippsClient, vippsReference, type VippsPayment } from "./vipps";
import type { Payment, PaymentAccount, PaymentStatus, ProviderId } from "./types";

export interface StartResult {
  providerReference: string;
  providerPaymentId?: string | null;
  redirectUrl: string;
}

export interface ProviderSnapshot {
  status: PaymentStatus;
  authorizedAmount: number;
  capturedAmount: number;
  refundedAmount: number;
  providerPaymentId?: string | null;
  /** Stripe-kunde og lagret kort (når kortet lagres for depositum). */
  customerId?: string | null;
  paymentMethodId?: string | null;
}

export interface PaymentProvider {
  id: ProviderId;
  label: string;
  available(account: PaymentAccount): boolean;
  start(payment: Payment, account: PaymentAccount, attempt: number): Promise<StartResult>;
  fetch(payment: Payment, account: PaymentAccount): Promise<ProviderSnapshot>;
  capture(payment: Payment, account: PaymentAccount, amount: number): Promise<ProviderSnapshot>;
  refund(payment: Payment, account: PaymentAccount, amount: number): Promise<{ providerRefundId: string | null }>;
  cancel(payment: Payment, account: PaymentAccount): Promise<void>;
}

function returnUrl(payment: Payment) {
  return `${appUrl()}/betal/${payment.id}/kvittering`;
}

// ---------------------------------------------------------------------------
// Vipps MobilePay
// ---------------------------------------------------------------------------

function vippsMsn(account: PaymentAccount): string {
  return account.vippsMsn || vippsConfig().defaultMsn;
}

export function snapshotFromVipps(v: VippsPayment, total: number): ProviderSnapshot {
  const authorized = v.aggregate.authorizedAmount.value;
  const captured = v.aggregate.capturedAmount.value;
  const refunded = v.aggregate.refundedAmount.value;
  const cancelled = v.aggregate.cancelledAmount.value;
  let status: PaymentStatus;
  if (refunded > 0) status = refunded >= captured ? "refunded" : "partially_refunded";
  else if (captured > 0) status = "paid";
  else if (cancelled > 0 && cancelled >= authorized) status = "cancelled";
  else if (v.state === "AUTHORIZED") status = "authorized";
  else if (v.state === "ABORTED" || v.state === "TERMINATED") status = "cancelled";
  else if (v.state === "EXPIRED") status = "expired";
  else status = "pending";
  void total;
  return { status, authorizedAmount: authorized, capturedAmount: captured, refundedAmount: refunded };
}

export const vippsProvider: PaymentProvider = {
  id: "vipps",
  label: "Vipps MobilePay",
  available: (account) => vippsConfig().enabled && Boolean(vippsMsn(account)),
  async start(payment, account, attempt) {
    const reference = vippsReference(payment.id, attempt);
    const res = await new VippsClient().createPayment(vippsMsn(account), {
      reference,
      amount: payment.amount,
      currency: payment.currency,
      returnUrl: `${returnUrl(payment)}?ref=${reference}`,
      description: payment.description,
      phoneNumber: payment.guest.phone,
    });
    return { providerReference: reference, redirectUrl: res.redirectUrl };
  },
  async fetch(payment, account) {
    const v = await new VippsClient().getPayment(vippsMsn(account), payment.providerReference!);
    return snapshotFromVipps(v, payment.amount);
  },
  async capture(payment, account, amount) {
    const v = await new VippsClient().capture(
      vippsMsn(account),
      payment.providerReference!,
      amount,
      payment.currency,
      `capture-${payment.providerReference}-${amount}`,
    );
    return snapshotFromVipps(v, payment.amount);
  },
  async refund(payment, account, amount) {
    await new VippsClient().refund(vippsMsn(account), payment.providerReference!, amount, payment.currency);
    return { providerRefundId: null };
  },
  async cancel(payment, account) {
    await new VippsClient().cancel(vippsMsn(account), payment.providerReference!);
  },
};

// ---------------------------------------------------------------------------
// Stripe (kort, Apple Pay, Google Pay, Klarna m.m. via Checkout)
// ---------------------------------------------------------------------------

export function snapshotFromIntent(pi: Stripe.PaymentIntent): ProviderSnapshot {
  const captured = pi.amount_received ?? 0;
  const charge = typeof pi.latest_charge === "object" && pi.latest_charge ? pi.latest_charge : null;
  const refunded = charge?.amount_refunded ?? 0;
  let status: PaymentStatus;
  if (refunded > 0) status = refunded >= captured ? "refunded" : "partially_refunded";
  else if (pi.status === "succeeded") status = "paid";
  else if (pi.status === "requires_capture") status = "authorized";
  else if (pi.status === "canceled") status = "cancelled";
  else if (pi.status === "processing") status = "pending";
  else status = "pending";
  return {
    status,
    authorizedAmount: pi.status === "requires_capture" ? pi.amount_capturable : captured,
    capturedAmount: captured,
    refundedAmount: refunded,
    providerPaymentId: pi.id,
    customerId: typeof pi.customer === "string" ? pi.customer : (pi.customer?.id ?? null),
    paymentMethodId: typeof pi.payment_method === "string" ? pi.payment_method : (pi.payment_method?.id ?? null),
  };
}

export const stripeProvider: PaymentProvider = {
  id: "stripe",
  label: "Kort",
  available: () => stripeConfig().enabled,
  async start(payment, account) {
    const stripe = getStripe();
    const useConnect = Boolean(account.stripeAccountId && account.stripeChargesEnabled);
    const lang = payment.guestLang ?? "nb";
    const t = payT(lang);
    // Avtalt depositum: kortet lagres på en Stripe-kunde så reservasjonen kan legges nær innsjekk.
    const saveCard = Boolean(payment.protection?.deposit);
    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        locale: STRIPE_LOCALE[lang],
        customer_email: payment.guest.email,
        ...(saveCard ? { customer_creation: "always" as const } : {}),
        client_reference_id: payment.id,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: stripeCurrency(payment.currency),
              unit_amount: payment.amount,
              product_data: {
                name: payment.stay.propertyName,
                description: `${formatGuestDate(payment.stay.checkIn, lang, { day: "numeric", month: "short", year: "numeric" })} – ${formatGuestDate(payment.stay.checkOut, lang, { day: "numeric", month: "short", year: "numeric" })} · ${t.nights(payment.stay.nights)}`,
                ...(payment.stay.imageUrl ? { images: [payment.stay.imageUrl] } : {}),
              },
            },
          },
        ],
        payment_intent_data: {
          description: payment.description,
          metadata: { fjordly_payment_id: payment.id, organization_id: payment.organizationId },
          ...(saveCard ? { setup_future_usage: "off_session" as const } : {}),
          ...(useConnect
            ? {
                transfer_data: { destination: account.stripeAccountId! },
                ...(payment.applicationFee > 0 ? { application_fee_amount: payment.applicationFee } : {}),
                on_behalf_of: account.stripeAccountId!,
              }
            : {}),
        },
        metadata: { fjordly_payment_id: payment.id },
        success_url: `${returnUrl(payment)}?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${appUrl()}/betal/${payment.id}?avbrutt=1`,
        expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
      },
      { idempotencyKey: `checkout-${payment.id}-${Date.now()}` },
    );
    return { providerReference: session.id, redirectUrl: session.url! };
  },
  async fetch(payment) {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(payment.providerReference!);
    if (!session.payment_intent) {
      return {
        status: session.status === "expired" ? "expired" : "pending",
        authorizedAmount: 0,
        capturedAmount: 0,
        refundedAmount: 0,
      };
    }
    const piId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent.id;
    const pi = await stripe.paymentIntents.retrieve(piId, { expand: ["latest_charge"] });
    return snapshotFromIntent(pi);
  },
  async capture(payment) {
    const stripe = getStripe();
    const pi = await stripe.paymentIntents.capture(payment.providerPaymentId!, {}, { idempotencyKey: `capture-${payment.id}` });
    const full = await stripe.paymentIntents.retrieve(pi.id, { expand: ["latest_charge"] });
    return snapshotFromIntent(full);
  },
  async refund(payment, account, amount) {
    const stripe = getStripe();
    const useConnect = Boolean(account.stripeAccountId && account.stripeChargesEnabled);
    const refund = await stripe.refunds.create({
      payment_intent: payment.providerPaymentId!,
      amount,
      // Ved destination charges hentes pengene tilbake fra verten, og gebyret refunderes forholdsmessig.
      ...(useConnect ? { reverse_transfer: true, refund_application_fee: true } : {}),
      metadata: { fjordly_payment_id: payment.id },
    });
    return { providerRefundId: refund.id };
  },
  async cancel(payment) {
    const stripe = getStripe();
    if (payment.providerPaymentId) await stripe.paymentIntents.cancel(payment.providerPaymentId);
    else if (payment.providerReference) await stripe.checkout.sessions.expire(payment.providerReference);
  },
};

// ---------------------------------------------------------------------------
// Swish (Sverige, kun SEK). Ingen reservasjon: PAID betyr at pengene er trukket.
// ---------------------------------------------------------------------------

function swishAlias(account: PaymentAccount): string {
  return account.swishPayeeAlias || swishConfig().defaultPayeeAlias;
}

export function snapshotFromSwish(s: Pick<SwishPaymentRequest, "status">, amount: number, refunded: number): ProviderSnapshot {
  const status: PaymentStatus =
    s.status === "PAID" ? (refunded > 0 ? (refunded >= amount ? "refunded" : "partially_refunded") : "paid") : s.status === "CREATED" ? "pending" : s.status === "ERROR" ? "failed" : "cancelled";
  const paid = s.status === "PAID";
  return { status, authorizedAmount: paid ? amount : 0, capturedAmount: paid ? amount : 0, refundedAmount: refunded };
}

export const swishProvider: PaymentProvider = {
  id: "swish",
  label: "Swish",
  available: (account) => swishConfig().enabled && Boolean(swishAlias(account)),
  async start(payment, account) {
    const instructionId = swishInstructionId();
    const res = await new SwishClient().createPaymentRequest({
      instructionId,
      payeeAlias: swishAlias(account),
      amount: payment.amount,
      message: payment.stay.propertyName,
      payeePaymentReference: payment.id.replace(/-/g, "").slice(0, 32),
      callbackUrl: `${appUrl()}/api/webhooks/swish`,
    });
    const q = new URLSearchParams({ ref: instructionId, ...(res.token ? { token: res.token } : {}) });
    return { providerReference: instructionId, redirectUrl: `${appUrl()}/betal/${payment.id}/swish?${q}` };
  },
  async fetch(payment) {
    const s = await new SwishClient().getPaymentRequest(payment.providerReference!);
    return snapshotFromSwish(s, payment.amount, payment.refundedAmount);
  },
  async capture(payment) {
    // Swish har ingen reservasjon; fetch gir allerede "paid".
    return snapshotFromSwish({ status: "PAID" }, payment.amount, payment.refundedAmount);
  },
  async refund(payment, account, amount) {
    const client = new SwishClient();
    const original = await client.getPaymentRequest(payment.providerReference!);
    if (!original.paymentReference) throw new Error("Swish-betalingen mangler betalingsreferanse");
    const instructionId = swishInstructionId();
    await client.refund({
      instructionId,
      originalPaymentReference: original.paymentReference,
      payerAlias: swishAlias(account),
      amount,
      callbackUrl: `${appUrl()}/api/webhooks/swish`,
    });
    return { providerRefundId: instructionId };
  },
  async cancel(payment) {
    if (payment.providerReference) await new SwishClient().cancelPaymentRequest(payment.providerReference);
  },
};

// ---------------------------------------------------------------------------
// Demo: lokal simulering når ingen nøkler er satt
// ---------------------------------------------------------------------------

export const demoProvider: PaymentProvider = {
  id: "demo",
  label: "Demo",
  available: () => true,
  async start(payment, _account, attempt) {
    return { providerReference: `demo-${payment.id}-${attempt}`, redirectUrl: `${appUrl()}/betal/${payment.id}/demo` };
  },
  async fetch(payment) {
    return {
      status: payment.status,
      authorizedAmount: payment.authorizedAmount,
      capturedAmount: payment.capturedAmount,
      refundedAmount: payment.refundedAmount,
    };
  },
  async capture(payment, _account, amount) {
    return {
      status: "paid",
      authorizedAmount: payment.authorizedAmount,
      capturedAmount: amount,
      refundedAmount: payment.refundedAmount,
      ...(payment.protection?.deposit ? { customerId: "cus_demo", paymentMethodId: "pm_demo" } : {}),
    };
  },
  async refund() {
    return { providerRefundId: `demo-re-${Date.now()}` };
  },
  async cancel() {},
};

export const PROVIDERS: Record<ProviderId, PaymentProvider> = {
  vipps: vippsProvider,
  stripe: stripeProvider,
  swish: swishProvider,
  demo: demoProvider,
};

/**
 * Hvilke betalingsvalg gjesten ser. I demomodus vises Vipps og kort likevel, men begge går
 * til den simulerte betalingssiden.
 */
export type CheckoutChoice = "vipps" | "stripe" | "swish";

export function checkoutOptions(
  account: PaymentAccount,
  currency: string,
  mobilePayments: boolean = MOBILE_PAYMENTS_ENABLED,
): { choice: CheckoutChoice; provider: ProviderId; label: string }[] {
  // Simulert betaling bare der demo er lov. Ekte drift uten Stripe gir ingen valg (gjesten ser «kontakt verten»).
  const demo = simulatedPaymentsAllowed();
  const opts: { choice: CheckoutChoice; provider: ProviderId; label: string }[] = [];
  // Vipps MobilePay og Swish er skjult til de tilbys (se flags.ts).
  if (!mobilePayments) {
    if (demo || stripeProvider.available(account))
      opts.push({ choice: "stripe", provider: demo ? "demo" : "stripe", label: "Kort, Apple Pay eller Google Pay" });
    return opts;
  }
  // Swish: bare SEK. Vises først for svenske gjester.
  if (currency === "SEK" && (demo || swishProvider.available(account)))
    opts.push({ choice: "swish", provider: demo ? "demo" : "swish", label: "Swish" });
  // Vipps MobilePay: NOK, DKK og EUR.
  if (currency !== "SEK" && (demo || vippsProvider.available(account)))
    opts.push({ choice: "vipps", provider: demo ? "demo" : "vipps", label: "Vipps MobilePay" });
  if (demo || stripeProvider.available(account))
    opts.push({ choice: "stripe", provider: demo ? "demo" : "stripe", label: "Kort, Apple Pay eller Google Pay" });
  return opts;
}
