/**
 * Lagring for betalinger. `PaymentStore` er grensesnittet; i dag brukes en minnebasert
 * implementasjon med demodata slik at sidene fungerer uten database. Supabase-tabellene ligger i
 * supabase/migrations/20261212120000_payments.sql, og en Supabase-implementasjon av samme
 * grensesnitt kobles inn her når databasen er på plass.
 */
import { randomUUID } from "node:crypto";
import { quoteStay } from "@/lib/billing/tax";
import type {
  BillingOffer,
  QuoteRequest,
  Invoice,
  Payment,
  PaymentAccount,
  PaymentEvent,
  Refund,
  Subscription,
  TaxSettings,
} from "./types";

export interface PaymentStore {
  getPayment(id: string): Promise<Payment | null>;
  findPaymentByProviderReference(ref: string): Promise<Payment | null>;
  listPayments(organizationId: string): Promise<Payment[]>;
  savePayment(p: Payment): Promise<Payment>;

  /** Returnerer false hvis hendelsen allerede er behandlet (idempotens for webhooks). */
  recordEvent(e: Omit<PaymentEvent, "id" | "receivedAt">): Promise<boolean>;
  listEvents(paymentId: string): Promise<PaymentEvent[]>;

  saveRefund(r: Refund): Promise<Refund>;
  listRefunds(paymentId: string): Promise<Refund[]>;

  getTaxSettings(organizationId: string, propertyId: string | null): Promise<TaxSettings>;
  saveTaxSettings(s: TaxSettings): Promise<TaxSettings>;

  getAccount(organizationId: string): Promise<PaymentAccount>;
  saveAccount(a: PaymentAccount): Promise<PaymentAccount>;
  findAccountByStripeId(stripeAccountId: string): Promise<PaymentAccount | null>;
  /** Tildeler neste fakturanummer atomisk. */
  nextInvoiceNumber(organizationId: string, kind: Invoice["kind"]): Promise<string>;

  saveInvoice(i: Invoice): Promise<Invoice>;
  getInvoice(id: string): Promise<Invoice | null>;
  listInvoices(organizationId: string): Promise<Invoice[]>;

  getSubscription(organizationId: string): Promise<Subscription>;
  findSubscriptionByCustomer(stripeCustomerId: string): Promise<Subscription | null>;
  saveSubscription(s: Subscription): Promise<Subscription>;

  saveOffer(o: BillingOffer): Promise<BillingOffer>;
  getOffer(id: string): Promise<BillingOffer | null>;
  /** Alle tilbud, eller for én organisasjon. Nyeste først. */
  listOffers(organizationId?: string): Promise<BillingOffer[]>;

  saveQuoteRequest(q: QuoteRequest): Promise<QuoteRequest>;
  listQuoteRequests(organizationId?: string): Promise<QuoteRequest[]>;
}

export const DEMO_ORG_ID = "00000000-0000-4000-8000-000000000001";

const now = () => new Date().toISOString();

class MemoryStore implements PaymentStore {
  payments = new Map<string, Payment>();
  events: PaymentEvent[] = [];
  refunds = new Map<string, Refund>();
  taxSettings = new Map<string, TaxSettings>();
  accounts = new Map<string, PaymentAccount>();
  invoices = new Map<string, Invoice>();
  subscriptions = new Map<string, Subscription>();
  offers = new Map<string, BillingOffer>();
  quoteRequests = new Map<string, QuoteRequest>();

  async saveOffer(o: BillingOffer) {
    this.offers.set(o.id, o);
    return o;
  }
  async getOffer(id: string) {
    return this.offers.get(id) ?? null;
  }
  async listOffers(organizationId?: string) {
    return [...this.offers.values()]
      .filter((o) => !organizationId || o.organizationId === organizationId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  async saveQuoteRequest(q: QuoteRequest) {
    this.quoteRequests.set(q.id, q);
    return q;
  }
  async listQuoteRequests(organizationId?: string) {
    return [...this.quoteRequests.values()]
      .filter((q) => !organizationId || q.organizationId === organizationId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getPayment(id: string) {
    return this.payments.get(id) ?? null;
  }
  async findPaymentByProviderReference(ref: string) {
    for (const p of this.payments.values()) if (p.providerReference === ref || p.providerPaymentId === ref) return p;
    return null;
  }
  async listPayments(organizationId: string) {
    return [...this.payments.values()]
      .filter((p) => p.organizationId === organizationId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  async savePayment(p: Payment) {
    const saved = { ...p, updatedAt: now() };
    this.payments.set(p.id, saved);
    return saved;
  }

  async recordEvent(e: Omit<PaymentEvent, "id" | "receivedAt">) {
    if (this.events.some((x) => x.provider === e.provider && x.externalId === e.externalId)) return false;
    this.events.push({ ...e, id: randomUUID(), receivedAt: now() });
    return true;
  }
  async listEvents(paymentId: string) {
    return this.events.filter((e) => e.paymentId === paymentId);
  }

  async saveRefund(r: Refund) {
    this.refunds.set(r.id, r);
    return r;
  }
  async listRefunds(paymentId: string) {
    return [...this.refunds.values()].filter((r) => r.paymentId === paymentId);
  }

  async getTaxSettings(organizationId: string, propertyId: string | null) {
    return (
      (propertyId && this.taxSettings.get(`${organizationId}:${propertyId}`)) ||
      this.taxSettings.get(`${organizationId}:`) || {
        organizationId,
        propertyId: null,
        country: "NO" as const,
        vatRegistered: false,
        pricesIncludeVat: true,
        municipalityCode: null,
      }
    );
  }
  async saveTaxSettings(s: TaxSettings) {
    this.taxSettings.set(`${s.organizationId}:${s.propertyId ?? ""}`, s);
    return s;
  }

  async getAccount(organizationId: string) {
    return (
      this.accounts.get(organizationId) ?? {
        organizationId,
        legalName: "Min utleie",
        orgNumber: null,
        address: null,
        email: null,
        stripeAccountId: null,
        stripeChargesEnabled: false,
        vippsMsn: null,
        bankAccount: null,
        invoicePrefix: "F",
        nextInvoiceNumber: 1001,
      }
    );
  }
  async saveAccount(a: PaymentAccount) {
    this.accounts.set(a.organizationId, a);
    return a;
  }
  async findAccountByStripeId(id: string) {
    for (const a of this.accounts.values()) if (a.stripeAccountId === id) return a;
    return null;
  }
  async nextInvoiceNumber(organizationId: string, kind: Invoice["kind"]) {
    const a = await this.getAccount(organizationId);
    const n = a.nextInvoiceNumber;
    await this.saveAccount({ ...a, nextInvoiceNumber: n + 1 });
    const prefix = kind === "credit_note" ? "K" : kind === "receipt" ? "Q" : a.invoicePrefix;
    return `${prefix}-${n}`;
  }

  async saveInvoice(i: Invoice) {
    this.invoices.set(i.id, i);
    return i;
  }
  async getInvoice(id: string) {
    return this.invoices.get(id) ?? null;
  }
  async listInvoices(organizationId: string) {
    return [...this.invoices.values()]
      .filter((i) => i.organizationId === organizationId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getSubscription(organizationId: string) {
    return (
      this.subscriptions.get(organizationId) ?? {
        organizationId,
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        plan: "starter" as const,
        interval: "month" as const,
        status: "active" as const,
        units: 0,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
        trialEndsAt: null,
        offerId: null,
        directBookingFeeBps: null,
        updatedAt: now(),
      }
    );
  }
  async findSubscriptionByCustomer(customerId: string) {
    for (const s of this.subscriptions.values()) if (s.stripeCustomerId === customerId) return s;
    return null;
  }
  async saveSubscription(s: Subscription) {
    const saved = { ...s, updatedAt: now() };
    this.subscriptions.set(s.organizationId, saved);
    return saved;
  }
}

function daysFromNow(d: number): string {
  const t = new Date();
  t.setUTCDate(t.getUTCDate() + d);
  return t.toISOString().slice(0, 10);
}

function seed(store: MemoryStore) {
  store.accounts.set(DEMO_ORG_ID, {
    organizationId: DEMO_ORG_ID,
    legalName: "Nordlys Utleie AS",
    orgNumber: "923 456 789",
    address: "Storgata 12, 9008 Tromsø",
    email: "post@nordlysutleie.no",
    stripeAccountId: null,
    stripeChargesEnabled: false,
    vippsMsn: null,
    bankAccount: "1503.12.34567",
    invoicePrefix: "F",
    nextInvoiceNumber: 1001,
  });
  store.taxSettings.set(`${DEMO_ORG_ID}:`, {
    organizationId: DEMO_ORG_ID,
    propertyId: null,
    country: "NO",
    vatRegistered: true,
    pricesIncludeVat: true,
    municipalityCode: "5501",
  });
  store.subscriptions.set(DEMO_ORG_ID, {
    organizationId: DEMO_ORG_ID,
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    plan: "trial",
    interval: "month",
    status: "trialing",
    units: 6,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    trialEndsAt: `${daysFromNow(9)}T23:59:59.000Z`,
    offerId: null,
    directBookingFeeBps: null,
    updatedAt: now(),
  });
  store.quoteRequests.set("demo-quote-1", {
    id: "demo-quote-1",
    organizationId: "00000000-0000-4000-8000-000000000002",
    units: 14,
    contactName: "Marte Lien",
    email: "marte@lofotenrorbu.example",
    phone: "+47 900 00 000",
    message: "Vi har 14 rorbuer i Reine og bruker Booking.com og Airbnb.",
    status: "new",
    createdAt: new Date(Date.now() - 5 * 36e5).toISOString(),
  });

  const demo: Array<{
    id: string;
    guest: string;
    email: string;
    property: string;
    image: string;
    checkInOffset: number;
    nights: number;
    nightly: number;
    cleaning: number;
    status: Payment["status"];
    provider: Payment["provider"];
    refunded?: number;
  }> = [
    {
      id: "b7c1e0a2-1f1d-4c55-9a1e-6f0c2d9e1a01",
      guest: "Ingrid Solberg",
      email: "ingrid@example.com",
      property: "Fjordhytta Kvaløya",
      image: "https://images.unsplash.com/photo-1792273879698-35387f47a4da?auto=format&fit=crop&w=1200&q=75",
      checkInOffset: 24,
      nights: 3,
      nightly: 2450_00,
      cleaning: 900_00,
      status: "requires_payment",
      provider: null,
    },
    {
      id: "b7c1e0a2-1f1d-4c55-9a1e-6f0c2d9e1a02",
      guest: "Lukas Berg",
      email: "lukas@example.com",
      property: "Nordlysloftet sentrum",
      image: "https://images.unsplash.com/photo-1643874626341-86b9b950a675?auto=format&fit=crop&w=1200&q=75",
      checkInOffset: 10,
      nights: 4,
      nightly: 1690_00,
      cleaning: 650_00,
      status: "paid",
      provider: "vipps",
    },
    {
      id: "b7c1e0a2-1f1d-4c55-9a1e-6f0c2d9e1a03",
      guest: "Emma Larsen",
      email: "emma@example.com",
      property: "Sjøhuset Tromvik",
      image: "https://images.unsplash.com/photo-1780558030135-967048764e01?auto=format&fit=crop&w=1200&q=75",
      checkInOffset: 40,
      nights: 7,
      nightly: 2190_00,
      cleaning: 1100_00,
      status: "paid",
      provider: "stripe",
    },
    {
      id: "b7c1e0a2-1f1d-4c55-9a1e-6f0c2d9e1a04",
      guest: "Jonas Nilsen",
      email: "jonas@example.com",
      property: "Nordlysloftet sentrum",
      image: "https://images.unsplash.com/photo-1643874626341-86b9b950a675?auto=format&fit=crop&w=1200&q=75",
      checkInOffset: -6,
      nights: 2,
      nightly: 1590_00,
      cleaning: 650_00,
      status: "partially_refunded",
      provider: "vipps",
      refunded: 650_00,
    },
    {
      id: "b7c1e0a2-1f1d-4c55-9a1e-6f0c2d9e1a05",
      guest: "Sara Holm",
      email: "sara@example.com",
      property: "Fjordhytta Kvaløya",
      image: "https://images.unsplash.com/photo-1792273879698-35387f47a4da?auto=format&fit=crop&w=1200&q=75",
      checkInOffset: 60,
      nights: 5,
      nightly: 2650_00,
      cleaning: 900_00,
      status: "expired",
      provider: "vipps",
    },
  ];

  demo.forEach((d, i) => {
    const checkIn = daysFromNow(d.checkInOffset);
    const checkOut = daysFromNow(d.checkInOffset + d.nights);
    const quote = quoteStay({
      country: "NO",
      checkIn,
      nights: d.nights,
      vatRegistered: true,
      pricesIncludeVat: true,
      municipalityCode: "5501",
      lines: [
        { kind: "accommodation", description: `${d.nights} netter`, amount: d.nightly, quantity: d.nights },
        { kind: "cleaning", description: "Sluttrengjøring", amount: d.cleaning },
      ],
    });
    const paid = d.status === "paid" || d.status === "partially_refunded";
    const created = new Date(Date.now() - (i + 1) * 36e5 * 7).toISOString();
    store.payments.set(d.id, {
      id: d.id,
      organizationId: DEMO_ORG_ID,
      bookingId: null,
      propertyId: null,
      provider: d.provider,
      status: d.status,
      currency: quote.currency,
      amount: quote.grossTotal,
      authorizedAmount: paid ? quote.grossTotal : 0,
      capturedAmount: paid ? quote.grossTotal : 0,
      refundedAmount: d.refunded ?? 0,
      applicationFee: 0,
      description: `${d.property}, ${d.nights} netter`,
      guest: { name: d.guest, email: d.email },
      stay: {
        propertyName: d.property,
        checkIn,
        checkOut,
        nights: d.nights,
        guests: 2,
        imageUrl: d.image,
      },
      quote,
      providerReference: d.provider ? `demo-${d.id.slice(-6)}` : null,
      providerPaymentId: null,
      redirectUrl: null,
      expiresAt: null,
      paidAt: paid ? created : null,
      createdAt: created,
      updatedAt: created,
    });
  });
}

const globalForStore = globalThis as unknown as { __fjordlyPaymentStore?: PaymentStore };

export function getPaymentStore(): PaymentStore {
  if (!globalForStore.__fjordlyPaymentStore) {
    const store = new MemoryStore();
    if (process.env.FJORDLY_DEMO_DATA !== "off") seed(store);
    globalForStore.__fjordlyPaymentStore = store;
  }
  return globalForStore.__fjordlyPaymentStore;
}

export function newId(): string {
  return randomUUID();
}
