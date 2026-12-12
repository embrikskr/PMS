/**
 * Lagring for betalinger. `PaymentStore` er grensesnittet. Med Supabase satt opp (URL, anon-nøkkel
 * og SUPABASE_SERVICE_ROLE_KEY) lagres alt i databasen (supabase-store.ts). Uten Supabase brukes
 * en minnebasert implementasjon med demodata, slik at sidene virker lokalt uten kontoer.
 */
import { randomUUID } from "node:crypto";
import { quoteStay } from "@/lib/billing/tax";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { serviceStoreMode } from "./persistence";
import type { CancellationPolicyId } from "./policies";
import { SupabasePaymentStore } from "./supabase-store";
import type {
  BillingOffer,
  DamageProtectionSetting,
  DepositHold,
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
  /**
   * Webhooks: tar hendelsen til behandling. false hvis den allerede er ferdig behandlet eller
   * behandles akkurat nå. Etterpå: markEventProcessed (ok) eller releaseEvent (feilet, prøv igjen).
   */
  claimEvent(e: Omit<PaymentEvent, "id" | "receivedAt">): Promise<boolean>;
  markEventProcessed(provider: PaymentEvent["provider"], externalId: string): Promise<void>;
  releaseEvent(provider: PaymentEvent["provider"], externalId: string): Promise<void>;
  /** Setter receiptSentAt atomisk. false hvis kvitteringen allerede er sendt. */
  claimReceipt(paymentId: string): Promise<boolean>;
  /** Ubetalte bookingbetalinger som har gått ut på tid, på tvers av organisasjoner (cron). */
  listStalePayments(nowIso: string): Promise<Payment[]>;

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
  /** Abonnement som løper i Stripe (for daglig synk av antall enheter). */
  listStripeSubscriptions(): Promise<Subscription[]>;
  /** Antall aktive enheter i PMS-et, eller null når lageret ikke vet det (demo). */
  countUnits(organizationId: string): Promise<number | null>;

  /** Avbestillingsregler: propertyId null = organisasjonens standard. */
  listPolicySettings(organizationId: string): Promise<{ propertyId: string | null; policyId: CancellationPolicyId }[]>;
  /** policyId null fjerner raden (eiendommen følger standarden igjen). */
  savePolicySetting(organizationId: string, propertyId: string | null, policyId: CancellationPolicyId | null): Promise<void>;

  listProtectionSettings(organizationId: string): Promise<DamageProtectionSetting[]>;
  saveProtectionSetting(s: DamageProtectionSetting): Promise<DamageProtectionSetting>;
  deleteProtectionSetting(organizationId: string, propertyId: string | null): Promise<void>;

  saveDepositHold(h: DepositHold): Promise<DepositHold>;
  getDepositHold(id: string): Promise<DepositHold | null>;
  findDepositHoldByPayment(paymentId: string): Promise<DepositHold | null>;
  listDepositHolds(organizationId: string): Promise<DepositHold[]>;
  /** Reservasjoner som cron må se på: planlagte som skal legges, og aktive (frigis/fornyes). */
  listOpenDepositHolds(): Promise<DepositHold[]>;
}

export const DEMO_ORG_ID = "00000000-0000-4000-8000-000000000001";

const now = () => new Date().toISOString();

export class MemoryStore implements PaymentStore {
  policySettings = new Map<string, CancellationPolicyId>();
  protectionSettings = new Map<string, DamageProtectionSetting>();
  depositHolds = new Map<string, DepositHold>();
  receipts = new Set<string>();

  async claimEvent(e: Omit<PaymentEvent, "id" | "receivedAt">) {
    const existing = this.events.find((x) => x.provider === e.provider && x.externalId === e.externalId);
    if (existing) {
      // Et avbrutt forsøk (prosessen døde midt i) kan tas på nytt etter to minutter.
      if (existing.processedAt || Date.now() - Date.parse(existing.receivedAt) < 120_000) return false;
      existing.receivedAt = now();
      return true;
    }
    this.events.push({ ...e, id: randomUUID(), receivedAt: now(), processedAt: null });
    return true;
  }
  async markEventProcessed(provider: PaymentEvent["provider"], externalId: string) {
    const e = this.events.find((x) => x.provider === provider && x.externalId === externalId);
    if (e) e.processedAt = now();
  }
  async releaseEvent(provider: PaymentEvent["provider"], externalId: string) {
    this.events = this.events.filter((x) => !(x.provider === provider && x.externalId === externalId && !x.processedAt));
  }
  async claimReceipt(paymentId: string) {
    const p = this.payments.get(paymentId);
    if (!p || p.receiptSentAt || this.receipts.has(paymentId)) return false;
    this.receipts.add(paymentId);
    this.payments.set(paymentId, { ...p, receiptSentAt: now() });
    return true;
  }
  async listStalePayments(nowIso: string) {
    return [...this.payments.values()].filter(
      (p) => p.bookingId && p.expiresAt && p.expiresAt < nowIso && (p.status === "requires_payment" || p.status === "pending"),
    );
  }
  async listStripeSubscriptions() {
    return [...this.subscriptions.values()].filter((s) => s.stripeSubscriptionId);
  }
  async countUnits(): Promise<number | null> {
    return null;
  }

  async listPolicySettings(organizationId: string) {
    const out: { propertyId: string | null; policyId: CancellationPolicyId }[] = [];
    for (const [k, policyId] of this.policySettings) {
      const [org, propertyId] = k.split("|");
      if (org === organizationId) out.push({ propertyId: propertyId || null, policyId });
    }
    return out;
  }
  async savePolicySetting(organizationId: string, propertyId: string | null, policyId: CancellationPolicyId | null) {
    const k = `${organizationId}|${propertyId ?? ""}`;
    if (policyId) this.policySettings.set(k, policyId);
    else this.policySettings.delete(k);
  }

  async listProtectionSettings(organizationId: string) {
    return [...this.protectionSettings.values()].filter((s) => s.organizationId === organizationId);
  }
  async saveProtectionSetting(s: DamageProtectionSetting) {
    this.protectionSettings.set(`${s.organizationId}|${s.propertyId ?? ""}`, s);
    return s;
  }
  async deleteProtectionSetting(organizationId: string, propertyId: string | null) {
    this.protectionSettings.delete(`${organizationId}|${propertyId ?? ""}`);
  }

  async saveDepositHold(h: DepositHold) {
    const saved = { ...h, updatedAt: now() };
    this.depositHolds.set(h.id, saved);
    return saved;
  }
  async getDepositHold(id: string) {
    return this.depositHolds.get(id) ?? null;
  }
  async findDepositHoldByPayment(paymentId: string) {
    for (const h of this.depositHolds.values()) if (h.paymentId === paymentId) return h;
    return null;
  }
  async listDepositHolds(organizationId: string) {
    return [...this.depositHolds.values()].filter((h) => h.organizationId === organizationId).sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  }
  async listOpenDepositHolds() {
    return [...this.depositHolds.values()].filter((h) => h.status === "scheduled" || h.status === "held");
  }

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
    this.events.push({ ...e, id: randomUUID(), receivedAt: now(), processedAt: now() });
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
        // Ingen rad = ikke noe abonnement ennå. "trial" er databasens verdi for «ingen plan».
        plan: "trial" as const,
        interval: "month" as const,
        status: "incomplete" as const,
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
  store.accounts.get(DEMO_ORG_ID)!.displayName = "Nordlys Utleie";
  // Demo: to depositum så /app/avtaler viser flyten (planlagt og reservert).
  const holdBase = {
    organizationId: DEMO_ORG_ID,
    paymentId: null,
    bookingId: null,
    propertyId: null,
    currency: "NOK" as const,
    capturedAmount: 0,
    captureReason: null,
    stripeCustomerId: "cus_demo",
    stripePaymentMethodId: "pm_demo",
    lastError: null,
    createdAt: now(),
    updatedAt: now(),
  };
  store.depositHolds.set("demo-hold-1", {
    ...holdBase,
    id: "demo-hold-1",
    status: "scheduled",
    amount: 3000_00,
    guestName: "Emma Larsen",
    propertyName: "Sjøhuset Tromvik",
    checkIn: daysFromNow(12),
    checkOut: daysFromNow(15),
    holdOn: daysFromNow(10),
    releaseOn: daysFromNow(18),
    heldAt: null,
    stripePaymentIntentId: null,
  });
  store.depositHolds.set("demo-hold-2", {
    ...holdBase,
    id: "demo-hold-2",
    status: "held",
    amount: 2000_00,
    guestName: "Lukas Berg",
    propertyName: "Nordlysloftet sentrum",
    checkIn: daysFromNow(1),
    checkOut: daysFromNow(3),
    holdOn: daysFromNow(-1),
    releaseOn: daysFromNow(6),
    heldAt: new Date(Date.now() - 864e5).toISOString(),
    stripePaymentIntentId: "pi_demo_seed",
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

/** true når betalinger lagres i Supabase (ellers minne/demo). */
export function paymentsPersisted(): boolean {
  return isSupabaseConfigured && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function getPaymentStore(): PaymentStore {
  if (!globalForStore.__fjordlyPaymentStore) {
    // Kaster i produksjon hvis Supabase er satt opp uten service role-nøkkel: aldri betalinger i minnet der.
    if (serviceStoreMode("payments", "Betalinger") === "live") {
      globalForStore.__fjordlyPaymentStore = new SupabasePaymentStore();
    } else {
      const store = new MemoryStore();
      // Demodata bare når Supabase ikke er satt opp i det hele tatt: ekte brukere ser aldri demorader.
      if (!isSupabaseConfigured && process.env.FJORDLY_DEMO_DATA !== "off") seed(store);
      globalForStore.__fjordlyPaymentStore = store;
    }
  }
  return globalForStore.__fjordlyPaymentStore;
}

export function newId(): string {
  return randomUUID();
}
