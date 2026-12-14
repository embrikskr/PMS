import type { Currency } from "@/lib/billing/money";
import type { Country, StayLineInput, StayQuote } from "@/lib/billing/tax";
import type { GuestLang } from "@/lib/guest-lang";
import type { CancellationPolicyId } from "./policies";

export type ProviderId = "stripe" | "vipps" | "swish" | "demo";

export type PaymentStatus =
  | "requires_payment" // opprettet, gjesten har ikke betalt
  | "pending" // gjesten er sendt til Vipps/Stripe
  | "authorized" // reservert, ikke trukket
  | "paid" // trukket (captured)
  | "partially_refunded"
  | "refunded"
  | "cancelled"
  | "failed"
  | "expired";

export interface GuestInfo {
  name: string;
  email?: string;
  phone?: string;
}

export interface Payment {
  id: string;
  organizationId: string;
  bookingId: string | null;
  propertyId: string | null;
  /** Hvilken leverandør gjesten valgte. Null til gjesten har valgt. */
  provider: ProviderId | null;
  status: PaymentStatus;
  currency: Currency;
  /** Totalbeløp i øre inkl. mva og avgifter. */
  amount: number;
  authorizedAmount: number;
  capturedAmount: number;
  refundedAmount: number;
  /** Plattformgebyr (Stripe Connect application fee) i øre. */
  applicationFee: number;
  description: string;
  guest: GuestInfo;
  stay: {
    propertyName: string;
    unitName?: string;
    checkIn: string;
    checkOut: string;
    nights: number;
    guests: number;
    imageUrl?: string;
  };
  quote: StayQuote;
  /** Vipps-referanse eller Stripe Checkout Session-id. */
  providerReference: string | null;
  /** Stripe PaymentIntent-id, når den finnes. */
  providerPaymentId: string | null;
  redirectUrl: string | null;
  expiresAt: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Avbestillingsregelen som gjaldt da betalingen ble opprettet. */
  cancellationPolicyId?: CancellationPolicyId | null;
  /** Skadegebyr (inngår i amount, refunderes ikke) og avtalt depositum. */
  protection?: PaymentProtection | null;
  /** Gjestens språk: betalingsside, Stripe Checkout og kvittering på e-post. */
  guestLang?: GuestLang | null;
  /** false: ingen kvittering på e-post (f.eks. når bookingbekreftelsen dekker betalingen). */
  sendReceipt?: boolean;
  receiptSentAt?: string | null;
  /** Stripe-kunde og lagret kort, brukt til depositum-reservasjon nær innsjekk. */
  stripeCustomerId?: string | null;
  stripePaymentMethodId?: string | null;
}

export interface PaymentProtection {
  /** Skadegebyr inkl. mva i øre. Del av amount, refunderes ikke ved avbestilling. */
  damageFee: number;
  deposit: { amount: number; holdDaysBefore: number; releaseDaysAfter: number } | null;
}

export type DamageProtectionMode = "none" | "fee" | "deposit";

/** Vertens valg for skadedekning. propertyId null = organisasjonens standard. */
export interface DamageProtectionSetting {
  organizationId: string;
  propertyId: string | null;
  mode: DamageProtectionMode;
  /** Skadegebyr i øre (slik verten har satt prisen, se pricesIncludeVat). */
  feeAmount: number;
  /** Depositum i øre. */
  depositAmount: number;
  /** Reservasjonen legges på kortet så mange dager før innsjekk. */
  holdDaysBefore: number;
  /** Frigis så mange dager etter utsjekk hvis verten ikke har trukket. */
  releaseDaysAfter: number;
}

export type DepositHoldStatus = "scheduled" | "held" | "released" | "captured" | "failed" | "cancelled";

/** Depositum som reservasjon på gjestens kort. */
export interface DepositHold {
  id: string;
  organizationId: string;
  paymentId: string | null;
  bookingId: string | null;
  propertyId: string | null;
  status: DepositHoldStatus;
  currency: Currency;
  amount: number;
  capturedAmount: number;
  captureReason: string | null;
  guestName: string;
  propertyName: string;
  checkIn: string;
  checkOut: string;
  /** ISO-dato reservasjonen legges på kortet. */
  holdOn: string;
  /** ISO-dato den frigis automatisk. */
  releaseOn: string;
  heldAt: string | null;
  stripeCustomerId: string | null;
  stripePaymentMethodId: string | null;
  stripePaymentIntentId: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentEvent {
  id: string;
  paymentId: string | null;
  provider: ProviderId;
  type: string;
  /** Leverandørens unike id for hendelsen, for å hindre dobbel behandling. */
  externalId: string;
  payload: unknown;
  receivedAt: string;
  /** Satt når hendelsen er ferdig behandlet (webhooks). */
  processedAt?: string | null;
}

export interface Refund {
  id: string;
  paymentId: string;
  amount: number;
  reason: string;
  status: "pending" | "succeeded" | "failed";
  providerRefundId: string | null;
  creditNoteId: string | null;
  createdAt: string;
}

export interface TaxSettings {
  organizationId: string;
  propertyId: string | null;
  country: Country;
  vatRegistered: boolean;
  pricesIncludeVat: boolean;
  municipalityCode: string | null;
}

export interface PaymentAccount {
  organizationId: string;
  /** Firmanavn og org.nr. som står på fakturaen. */
  legalName: string;
  orgNumber: string | null;
  address: string | null;
  email: string | null;
  /** Stripe Connect-konto (Express). */
  stripeAccountId: string | null;
  stripeChargesEnabled: boolean;
  /** Vipps MobilePay salgsenhet (Merchant Serial Number). Northguest bruker partnernøkler. */
  vippsMsn: string | null;
  /** Swish-nummer (123...) for svenske utleiere. Mangler det, brukes SWISH_PAYEE_ALIAS. */
  swishPayeeAlias?: string | null;
  /** Kontonummer for faktura (vises kun på faktura, aldri brukt til trekk). */
  bankAccount: string | null;
  invoicePrefix: string;
  nextInvoiceNumber: number;
  /** Navnet gjesten kjenner verten under (organisasjonens navn), og logo hvis den finnes. */
  displayName?: string | null;
  logoUrl?: string | null;
}

export interface InvoiceLine {
  description: string;
  quantity: number;
  /** Enhetspris ekskl. mva i øre. */
  unitNet: number;
  net: number;
  vatRate: number;
  vat: number;
  gross: number;
}

export interface Invoice {
  id: string;
  organizationId: string;
  paymentId: string | null;
  bookingId: string | null;
  kind: "invoice" | "credit_note" | "receipt";
  /** For kreditnota: fakturaen den krediterer. */
  creditsInvoiceId: string | null;
  number: string;
  issueDate: string;
  dueDate: string | null;
  currency: Currency;
  seller: { name: string; orgNumber: string | null; vatRegistered: boolean; address: string | null; email: string | null; bankAccount: string | null };
  buyer: GuestInfo & { address?: string };
  lines: InvoiceLine[];
  netTotal: number;
  vatTotal: number;
  grossTotal: number;
  vatByRate: { rate: number; net: number; vat: number }[];
  vatLabel: string;
  paidAmount: number;
  note: string | null;
  createdAt: string;
}

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "incomplete_expired"
  | "unpaid"
  | "paused";

export interface Subscription {
  organizationId: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  plan: "trial" | "starter" | "pro" | "business";
  interval: "month" | "year";
  status: SubscriptionStatus;
  units: number;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  trialEndsAt: string | null;
  /** Tilbudet abonnementet bygger på, hvis kunden har egen pris. */
  offerId: string | null;
  /** Overstyrer planens gebyr på direktebookinger (fra tilbud). */
  directBookingFeeBps: number | null;
  updatedAt: string;
}

/** Egen pris for en bedrift, satt av Northguest-admin. */
export interface BillingOffer {
  id: string;
  organizationId: string;
  /** Navn på kunden slik admin ser det. */
  customerName: string;
  plan: "pro" | "business";
  status: "sent" | "accepted" | "withdrawn" | "expired";
  /** per_unit: amount gjelder per enhet per periode. flat: fast beløp per periode. */
  pricing: "per_unit" | "flat";
  /** Øre ekskl. mva, per periode (og per enhet ved per_unit). */
  amount: number;
  interval: "month" | "year";
  units: number;
  directBookingFeeBps: number | null;
  trialDays: number;
  /** Vises for kunden. */
  note: string | null;
  validUntil: string | null;
  stripePriceId: string | null;
  createdBy: string | null;
  createdAt: string;
  acceptedAt: string | null;
}

export interface QuoteRequest {
  id: string;
  organizationId: string;
  units: number;
  contactName: string;
  email: string;
  phone: string | null;
  message: string | null;
  status: "new" | "offered" | "closed";
  createdAt: string;
}

/** Det som trengs for å opprette en betalingsforespørsel (betalingslenke) til en gjest. */
export interface CreatePaymentRequestInput {
  organizationId: string;
  bookingId?: string | null;
  propertyId?: string | null;
  guest: GuestInfo;
  stay: Payment["stay"];
  lines: StayLineInput[];
  description?: string;
  expiresInHours?: number;
  /** Overstyrer organisasjonens avgiftsoppsett for denne eiendommen (land og kommune). */
  taxOverrides?: { country?: import("@/lib/billing/tax").Country; municipalityCode?: string | null };
  /** Gjestens språk (nb, en, de, sv, da, fi). */
  guestLang?: GuestLang | null;
  /** Sett false for å slå av kvittering på e-post for denne betalingen. Standard: true. */
  sendReceipt?: boolean;
  /**
   * Resultatet av getDamageProtection(orgId, propertyId). Skadegebyret legges til som egen linje
   * (hvis det ikke allerede ligger i lines), og depositum reserveres på kortet nær innsjekk.
   */
  damageProtection?: { lines: StayLineInput[]; deposit: PaymentProtection["deposit"] } | null;
}
