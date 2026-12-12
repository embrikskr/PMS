/**
 * PaymentStore mot Supabase (tabellene i 20261212120000_payments.sql og
 * 20261213050000_payments_persist.sql). Bruker service_role fordi gjestesiden, webhooks og cron
 * ikke har innlogget bruker: tilgang sjekkes i rutene (requireOrganizationId), og alle spørringer
 * filtrerer eksplisitt på organization_id eller en uuid som ikke kan gjettes.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeOrgPlan } from "@/lib/billing/plans";
import type { Country } from "@/lib/billing/tax";
import type { CancellationPolicyId } from "./policies";
import type { PaymentStore } from "./store";
import type {
  BillingOffer,
  DamageProtectionSetting,
  DepositHold,
  Invoice,
  InvoiceLine,
  Payment,
  PaymentAccount,
  PaymentEvent,
  QuoteRequest,
  Refund,
  Subscription,
  TaxSettings,
} from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = SupabaseClient<any, any, any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Fremmednøkler er uuid: demo-id-er («b12», «p1») lagres ikke. */
const uuidOrNull = (v: string | null | undefined) => (v && UUID.test(v) ? v : null);

function fail(what: string, error: { message: string; code?: string } | null): void {
  if (error) throw new Error(`Database (${what}): ${error.message}`);
}

const COUNTRIES: Country[] = ["NO", "SE", "DK", "FI"];

function toPayment(r: Row): Payment {
  return {
    id: r.id,
    organizationId: r.organization_id,
    bookingId: r.booking_id,
    propertyId: r.property_id,
    provider: r.provider === "manual" ? null : r.provider,
    status: r.status,
    currency: r.currency,
    amount: Number(r.amount_minor),
    authorizedAmount: Number(r.authorized_minor),
    capturedAmount: Number(r.captured_minor),
    refundedAmount: Number(r.refunded_minor),
    applicationFee: Number(r.application_fee_minor),
    description: r.description,
    guest: { name: r.guest_name, email: r.guest_email ?? undefined, phone: r.guest_phone ?? undefined },
    stay: r.stay,
    quote: r.quote,
    providerReference: r.provider_reference,
    providerPaymentId: r.provider_payment_id,
    redirectUrl: r.redirect_url,
    expiresAt: r.expires_at ? new Date(r.expires_at).toISOString() : null,
    paidAt: r.paid_at ? new Date(r.paid_at).toISOString() : null,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
    cancellationPolicyId: r.cancellation_policy_id ?? null,
    protection: r.protection ?? null,
    guestLang: r.guest_lang ?? null,
    sendReceipt: r.send_receipt !== false,
    receiptSentAt: r.receipt_sent_at ? new Date(r.receipt_sent_at).toISOString() : null,
    stripeCustomerId: r.stripe_customer_id ?? null,
    stripePaymentMethodId: r.stripe_payment_method_id ?? null,
  };
}

function fromPayment(p: Payment): Row {
  return {
    id: p.id,
    organization_id: p.organizationId,
    booking_id: uuidOrNull(p.bookingId),
    property_id: uuidOrNull(p.propertyId),
    provider: p.provider,
    status: p.status,
    currency: p.currency,
    amount_minor: p.amount,
    authorized_minor: p.authorizedAmount,
    captured_minor: p.capturedAmount,
    refunded_minor: Math.min(p.refundedAmount, p.capturedAmount),
    application_fee_minor: p.applicationFee,
    description: p.description,
    guest_name: p.guest.name,
    guest_email: p.guest.email ?? null,
    guest_phone: p.guest.phone ?? null,
    stay: p.stay,
    quote: p.quote,
    provider_reference: p.providerReference,
    provider_payment_id: p.providerPaymentId,
    redirect_url: p.redirectUrl,
    expires_at: p.expiresAt,
    paid_at: p.paidAt,
    created_at: p.createdAt,
    cancellation_policy_id: p.cancellationPolicyId ?? null,
    protection: p.protection ?? null,
    guest_lang: p.guestLang ?? null,
    send_receipt: p.sendReceipt !== false,
    stripe_customer_id: p.stripeCustomerId ?? null,
    stripe_payment_method_id: p.stripePaymentMethodId ?? null,
  };
}

function toInvoice(r: Row): Invoice {
  const lines: InvoiceLine[] = ((r.invoice_lines as Row[] | null) ?? [])
    .sort((a, b) => a.position - b.position)
    .map((l) => ({
      description: l.description,
      quantity: Number(l.quantity),
      unitNet: Number(l.unit_net_minor),
      net: Number(l.net_minor),
      vatRate: Number(l.vat_rate),
      vat: Number(l.vat_minor),
      gross: Number(l.gross_minor),
    }));
  return {
    id: r.id,
    organizationId: r.organization_id,
    paymentId: r.payment_id,
    bookingId: r.booking_id,
    kind: r.kind,
    creditsInvoiceId: r.credits_invoice_id,
    number: r.number,
    issueDate: r.issue_date,
    dueDate: r.due_date,
    currency: r.currency,
    seller: r.seller,
    buyer: r.buyer,
    lines,
    netTotal: Number(r.net_minor),
    vatTotal: Number(r.vat_minor),
    grossTotal: Number(r.gross_minor),
    vatByRate: r.vat_by_rate,
    vatLabel: r.vat_label,
    paidAmount: Number(r.paid_minor),
    note: r.note,
    createdAt: new Date(r.created_at).toISOString(),
  };
}

function toSubscription(r: Row): Subscription {
  return {
    organizationId: r.organization_id,
    stripeCustomerId: r.stripe_customer_id,
    stripeSubscriptionId: r.stripe_subscription_id,
    // null/"none"/"trial"/ukjent = ingen plan valgt (tåler både gammel og ny standard i databasen).
    plan: normalizeOrgPlan(r.plan),
    interval: r.billing_interval === "year" ? "year" : "month",
    status: r.status ?? "incomplete",
    units: r.units ?? 0,
    currentPeriodEnd: r.current_period_end ? new Date(r.current_period_end).toISOString() : null,
    cancelAtPeriodEnd: r.cancel_at_period_end,
    trialEndsAt: r.trial_ends_at ? new Date(r.trial_ends_at).toISOString() : null,
    offerId: r.offer_id,
    directBookingFeeBps: r.direct_booking_fee_bps,
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

function toOffer(r: Row): BillingOffer {
  return {
    id: r.id,
    organizationId: r.organization_id,
    customerName: r.customer_name,
    plan: r.plan,
    status: r.status,
    pricing: r.pricing,
    amount: Number(r.amount_minor),
    interval: r.billing_interval,
    units: r.units,
    directBookingFeeBps: r.direct_booking_fee_bps,
    trialDays: r.trial_days,
    note: r.note,
    validUntil: r.valid_until,
    stripePriceId: r.stripe_price_id,
    createdBy: r.created_by,
    createdAt: new Date(r.created_at).toISOString(),
    acceptedAt: r.accepted_at ? new Date(r.accepted_at).toISOString() : null,
  };
}

function toQuoteRequest(r: Row): QuoteRequest {
  return {
    id: r.id,
    organizationId: r.organization_id,
    units: r.units,
    contactName: r.contact_name,
    email: r.email,
    phone: r.phone,
    message: r.message,
    status: r.status,
    createdAt: new Date(r.created_at).toISOString(),
  };
}

function toHold(r: Row): DepositHold {
  return {
    id: r.id,
    organizationId: r.organization_id,
    paymentId: r.payment_id,
    bookingId: r.booking_id,
    propertyId: r.property_id,
    status: r.status,
    currency: r.currency,
    amount: Number(r.amount_minor),
    capturedAmount: Number(r.captured_minor),
    captureReason: r.capture_reason,
    guestName: r.guest_name,
    propertyName: r.property_name,
    checkIn: r.check_in,
    checkOut: r.check_out,
    holdOn: r.hold_on,
    releaseOn: r.release_on,
    heldAt: r.held_at ? new Date(r.held_at).toISOString() : null,
    stripeCustomerId: r.stripe_customer_id,
    stripePaymentMethodId: r.stripe_payment_method_id,
    stripePaymentIntentId: r.stripe_payment_intent_id,
    lastError: r.last_error,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

function toProtection(r: Row): DamageProtectionSetting {
  return {
    organizationId: r.organization_id,
    propertyId: r.property_id,
    mode: r.mode,
    feeAmount: Number(r.fee_minor),
    depositAmount: Number(r.deposit_minor),
    holdDaysBefore: r.hold_days_before,
    releaseDaysAfter: r.release_days_after,
  };
}

export class SupabasePaymentStore implements PaymentStore {
  private client: Db | null = null;

  /** Kan settes i tester. Ellers lages admin-klienten ved første kall. */
  constructor(client?: Db) {
    this.client = client ?? null;
  }

  private async db(): Promise<Db> {
    if (!this.client) {
      const { createAdminClient } = await import("@/lib/supabase/server");
      this.client = createAdminClient() as unknown as Db;
    }
    return this.client;
  }

  // ---------- Betalinger ----------
  async getPayment(id: string) {
    if (!UUID.test(id)) return null;
    const { data, error } = await (await this.db()).from("payments").select("*").eq("id", id).maybeSingle();
    fail("payments", error);
    return data ? toPayment(data) : null;
  }
  async findPaymentByProviderReference(ref: string) {
    const db = await this.db();
    for (const col of ["provider_reference", "provider_payment_id"]) {
      const { data, error } = await db.from("payments").select("*").eq(col, ref).limit(1).maybeSingle();
      fail("payments", error);
      if (data) return toPayment(data);
    }
    return null;
  }
  async listPayments(organizationId: string) {
    const { data, error } = await (await this.db())
      .from("payments")
      .select("*")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
      .limit(2000);
    fail("payments", error);
    return (data ?? []).map(toPayment);
  }
  async savePayment(p: Payment) {
    const { data, error } = await (await this.db()).from("payments").upsert(fromPayment(p), { onConflict: "id" }).select("*").single();
    fail("payments", error);
    return toPayment(data);
  }
  async listStalePayments(nowIso: string) {
    const { data, error } = await (await this.db())
      .from("payments")
      .select("*")
      .in("status", ["requires_payment", "pending"])
      .not("booking_id", "is", null)
      .lt("expires_at", nowIso)
      .limit(500);
    fail("payments", error);
    return (data ?? []).map(toPayment);
  }
  async claimReceipt(paymentId: string) {
    const { data, error } = await (await this.db())
      .from("payments")
      .update({ receipt_sent_at: new Date().toISOString() })
      .eq("id", paymentId)
      .is("receipt_sent_at", null)
      .select("id");
    fail("payments", error);
    return (data ?? []).length > 0;
  }

  // ---------- Hendelser ----------
  private async insertEvent(e: Omit<PaymentEvent, "id" | "receivedAt">, processed: boolean): Promise<"ok" | "duplicate"> {
    const db = await this.db();
    const payment = uuidOrNull(e.paymentId) ? await this.getPayment(e.paymentId!) : null;
    const { error } = await db.from("payment_events").insert({
      organization_id: payment?.organizationId ?? null,
      payment_id: payment?.id ?? null,
      provider: e.provider,
      type: e.type,
      external_id: e.externalId,
      payload: e.payload ?? {},
      processed_at: processed ? new Date().toISOString() : null,
    });
    if (error?.code === "23505") return "duplicate";
    fail("payment_events", error);
    return "ok";
  }
  async recordEvent(e: Omit<PaymentEvent, "id" | "receivedAt">) {
    return (await this.insertEvent(e, true)) === "ok";
  }
  async claimEvent(e: Omit<PaymentEvent, "id" | "receivedAt">) {
    if ((await this.insertEvent(e, false)) === "ok") return true;
    // Finnes fra før: ferdig behandlet, under behandling, eller et forsøk som døde midt i.
    const stale = new Date(Date.now() - 120_000).toISOString();
    const { data, error } = await (await this.db())
      .from("payment_events")
      .update({ received_at: new Date().toISOString() })
      .eq("provider", e.provider)
      .eq("external_id", e.externalId)
      .is("processed_at", null)
      .lt("received_at", stale)
      .select("id");
    fail("payment_events", error);
    return (data ?? []).length > 0;
  }
  async markEventProcessed(provider: PaymentEvent["provider"], externalId: string) {
    const { error } = await (await this.db())
      .from("payment_events")
      .update({ processed_at: new Date().toISOString() })
      .eq("provider", provider)
      .eq("external_id", externalId);
    fail("payment_events", error);
  }
  async releaseEvent(provider: PaymentEvent["provider"], externalId: string) {
    const { error } = await (await this.db())
      .from("payment_events")
      .delete()
      .eq("provider", provider)
      .eq("external_id", externalId)
      .is("processed_at", null);
    fail("payment_events", error);
  }
  async listEvents(paymentId: string) {
    if (!UUID.test(paymentId)) return [];
    const { data, error } = await (await this.db()).from("payment_events").select("*").eq("payment_id", paymentId).order("received_at");
    fail("payment_events", error);
    return (data ?? []).map((r: Row) => ({
      id: r.id,
      paymentId: r.payment_id,
      provider: r.provider,
      type: r.type,
      externalId: r.external_id,
      payload: r.payload,
      receivedAt: new Date(r.received_at).toISOString(),
      processedAt: r.processed_at ? new Date(r.processed_at).toISOString() : null,
    }));
  }

  // ---------- Refusjoner ----------
  async saveRefund(r: Refund) {
    const payment = await this.getPayment(r.paymentId);
    if (!payment) throw new Error("Refusjon uten betaling");
    const { error } = await (await this.db()).from("refunds").upsert(
      {
        id: r.id,
        organization_id: payment.organizationId,
        payment_id: r.paymentId,
        amount_minor: r.amount,
        reason: r.reason,
        status: r.status,
        provider_refund_id: r.providerRefundId,
        credit_note_id: r.creditNoteId,
        created_at: r.createdAt,
      },
      { onConflict: "id" },
    );
    fail("refunds", error);
    return r;
  }
  async listRefunds(paymentId: string) {
    const { data, error } = await (await this.db()).from("refunds").select("*").eq("payment_id", paymentId).order("created_at");
    fail("refunds", error);
    return (data ?? []).map(
      (r: Row): Refund => ({
        id: r.id,
        paymentId: r.payment_id,
        amount: Number(r.amount_minor),
        reason: r.reason,
        status: r.status,
        providerRefundId: r.provider_refund_id,
        creditNoteId: r.credit_note_id,
        createdAt: new Date(r.created_at).toISOString(),
      }),
    );
  }

  // ---------- Betalingskonto og avgiftsoppsett ----------
  private async org(organizationId: string): Promise<Row | null> {
    const { data, error } = await (await this.db())
      .from("organizations")
      .select("id, name, org_number, vat_registered, country, email, address_line1, postal_code, city, logo_url")
      .eq("id", organizationId)
      .maybeSingle();
    fail("organizations", error);
    return data;
  }
  private async accountRow(organizationId: string): Promise<Row | null> {
    const { data, error } = await (await this.db()).from("payment_accounts").select("*").eq("organization_id", organizationId).maybeSingle();
    fail("payment_accounts", error);
    return data;
  }
  private toAccount(organizationId: string, a: Row | null, o: Row | null): PaymentAccount {
    const orgAddress = [o?.address_line1, [o?.postal_code, o?.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    return {
      organizationId,
      legalName: a?.legal_name || o?.name || "Utleier",
      orgNumber: a?.org_number ?? o?.org_number ?? null,
      address: a?.address ?? (orgAddress || null),
      email: a?.email ?? o?.email ?? null,
      stripeAccountId: a?.stripe_account_id ?? null,
      stripeChargesEnabled: Boolean(a?.stripe_charges_enabled),
      vippsMsn: a?.vipps_msn ?? null,
      swishPayeeAlias: a?.swish_payee_alias ?? null,
      bankAccount: a?.bank_account ?? null,
      invoicePrefix: a?.invoice_prefix ?? "F",
      nextInvoiceNumber: a?.next_invoice_number ?? 1001,
      displayName: o?.name ?? null,
      logoUrl: o?.logo_url ?? null,
    };
  }
  async getAccount(organizationId: string) {
    const [a, o] = await Promise.all([this.accountRow(organizationId), this.org(organizationId)]);
    return this.toAccount(organizationId, a, o);
  }
  async saveAccount(a: PaymentAccount) {
    // next_invoice_number røres ikke her: den tildeles atomisk av next_invoice_number().
    const { error } = await (await this.db()).from("payment_accounts").upsert(
      {
        organization_id: a.organizationId,
        legal_name: a.legalName,
        org_number: a.orgNumber,
        address: a.address,
        email: a.email,
        bank_account: a.bankAccount,
        stripe_account_id: a.stripeAccountId,
        stripe_charges_enabled: a.stripeChargesEnabled,
        vipps_msn: a.vippsMsn,
        swish_payee_alias: a.swishPayeeAlias ?? null,
        invoice_prefix: a.invoicePrefix,
      },
      { onConflict: "organization_id" },
    );
    fail("payment_accounts", error);
    return this.getAccount(a.organizationId);
  }
  async findAccountByStripeId(stripeAccountId: string) {
    const { data, error } = await (await this.db()).from("payment_accounts").select("*").eq("stripe_account_id", stripeAccountId).maybeSingle();
    fail("payment_accounts", error);
    if (!data) return null;
    return this.toAccount(data.organization_id, data, await this.org(data.organization_id));
  }
  async nextInvoiceNumber(organizationId: string, kind: Invoice["kind"]) {
    const { data, error } = await (await this.db()).rpc("next_invoice_number", { org: organizationId, kind });
    fail("next_invoice_number", error);
    return data as string;
  }

  async getTaxSettings(organizationId: string, propertyId: string | null): Promise<TaxSettings> {
    const db = await this.db();
    const [a, o] = await Promise.all([this.accountRow(organizationId), this.org(organizationId)]);
    let municipalityCode: string | null = a?.municipality_code ?? null;
    if (uuidOrNull(propertyId)) {
      const { data } = await db.from("properties").select("municipality_code").eq("organization_id", organizationId).eq("id", propertyId).maybeSingle();
      if (data?.municipality_code) municipalityCode = data.municipality_code;
    }
    const country = COUNTRIES.includes(o?.country) ? (o!.country as Country) : "NO";
    return {
      organizationId,
      propertyId: null,
      country,
      vatRegistered: Boolean(o?.vat_registered),
      pricesIncludeVat: a?.prices_include_vat ?? true,
      municipalityCode,
    };
  }
  async saveTaxSettings(s: TaxSettings) {
    const db = await this.db();
    // Land og mva-registrering ligger på organisasjonen (én kilde), resten på betalingsoppsettet.
    const { error: e1 } = await db.from("organizations").update({ country: s.country, vat_registered: s.vatRegistered }).eq("id", s.organizationId);
    fail("organizations", e1);
    const { error: e2 } = await db
      .from("payment_accounts")
      .upsert({ organization_id: s.organizationId, prices_include_vat: s.pricesIncludeVat, municipality_code: s.municipalityCode }, { onConflict: "organization_id" });
    fail("payment_accounts", e2);
    return s;
  }

  // ---------- Fakturaer ----------
  async saveInvoice(i: Invoice) {
    const db = await this.db();
    const { error } = await db.from("invoices").insert({
      id: i.id,
      organization_id: i.organizationId,
      payment_id: uuidOrNull(i.paymentId),
      booking_id: uuidOrNull(i.bookingId),
      kind: i.kind,
      credits_invoice_id: i.creditsInvoiceId,
      number: i.number,
      issue_date: i.issueDate,
      due_date: i.dueDate,
      currency: i.currency,
      seller: i.seller,
      buyer: i.buyer,
      net_minor: i.netTotal,
      vat_minor: i.vatTotal,
      gross_minor: i.grossTotal,
      vat_by_rate: i.vatByRate,
      vat_label: i.vatLabel,
      paid_minor: i.paidAmount,
      note: i.note,
      created_at: i.createdAt,
    });
    fail("invoices", error);
    if (i.lines.length) {
      const { error: e2 } = await db.from("invoice_lines").insert(
        i.lines.map((l, position) => ({
          invoice_id: i.id,
          organization_id: i.organizationId,
          position,
          description: l.description,
          quantity: l.quantity,
          unit_net_minor: l.unitNet,
          net_minor: l.net,
          vat_rate: l.vatRate,
          vat_minor: l.vat,
          gross_minor: l.gross,
        })),
      );
      fail("invoice_lines", e2);
    }
    return i;
  }
  async getInvoice(id: string) {
    if (!UUID.test(id)) return null;
    const { data, error } = await (await this.db()).from("invoices").select("*, invoice_lines(*)").eq("id", id).maybeSingle();
    fail("invoices", error);
    return data ? toInvoice(data) : null;
  }
  async listInvoices(organizationId: string) {
    const { data, error } = await (await this.db())
      .from("invoices")
      .select("*, invoice_lines(*)")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
      .limit(2000);
    fail("invoices", error);
    return (data ?? []).map(toInvoice);
  }

  // ---------- Abonnement ----------
  async getSubscription(organizationId: string): Promise<Subscription> {
    const { data, error } = await (await this.db()).from("subscriptions").select("*").eq("organization_id", organizationId).maybeSingle();
    fail("subscriptions", error);
    if (data) return toSubscription(data);
    return {
      organizationId,
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      plan: "trial",
      interval: "month",
      status: "incomplete",
      units: 0,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      trialEndsAt: null,
      offerId: null,
      directBookingFeeBps: null,
      updatedAt: new Date().toISOString(),
    };
  }
  async findSubscriptionByCustomer(stripeCustomerId: string) {
    const { data, error } = await (await this.db()).from("subscriptions").select("*").eq("stripe_customer_id", stripeCustomerId).maybeSingle();
    fail("subscriptions", error);
    return data ? toSubscription(data) : null;
  }
  async saveSubscription(s: Subscription) {
    const { data, error } = await (await this.db())
      .from("subscriptions")
      .upsert(
        {
          organization_id: s.organizationId,
          stripe_customer_id: s.stripeCustomerId,
          stripe_subscription_id: s.stripeSubscriptionId,
          plan: s.plan,
          billing_interval: s.interval,
          status: s.status,
          units: Math.max(0, Math.floor(s.units)),
          current_period_end: s.currentPeriodEnd,
          cancel_at_period_end: s.cancelAtPeriodEnd,
          trial_ends_at: s.trialEndsAt,
          offer_id: s.offerId,
          direct_booking_fee_bps: s.directBookingFeeBps,
        },
        { onConflict: "organization_id" },
      )
      .select("*")
      .single();
    fail("subscriptions", error);
    return toSubscription(data);
  }
  async listStripeSubscriptions() {
    const { data, error } = await (await this.db()).from("subscriptions").select("*").not("stripe_subscription_id", "is", null).limit(5000);
    fail("subscriptions", error);
    return (data ?? []).map(toSubscription);
  }
  async countUnits(organizationId: string) {
    const { count, error } = await (await this.db())
      .from("units")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId)
      .eq("is_active", true);
    if (error) return null;
    return count ?? 0;
  }

  // ---------- Tilbud ----------
  async saveOffer(o: BillingOffer) {
    const { error } = await (await this.db()).from("billing_offers").upsert(
      {
        id: o.id,
        organization_id: o.organizationId,
        customer_name: o.customerName,
        plan: o.plan,
        status: o.status,
        pricing: o.pricing,
        amount_minor: o.amount,
        billing_interval: o.interval,
        units: o.units,
        direct_booking_fee_bps: o.directBookingFeeBps,
        trial_days: o.trialDays,
        note: o.note,
        valid_until: o.validUntil,
        stripe_price_id: o.stripePriceId,
        created_by: o.createdBy,
        created_at: o.createdAt,
        accepted_at: o.acceptedAt,
      },
      { onConflict: "id" },
    );
    fail("billing_offers", error);
    return o;
  }
  async getOffer(id: string) {
    if (!UUID.test(id)) return null;
    const { data, error } = await (await this.db()).from("billing_offers").select("*").eq("id", id).maybeSingle();
    fail("billing_offers", error);
    return data ? toOffer(data) : null;
  }
  async listOffers(organizationId?: string) {
    let q = (await this.db()).from("billing_offers").select("*").order("created_at", { ascending: false }).limit(1000);
    if (organizationId) q = q.eq("organization_id", organizationId);
    const { data, error } = await q;
    fail("billing_offers", error);
    return (data ?? []).map(toOffer);
  }
  async saveQuoteRequest(q: QuoteRequest) {
    const { error } = await (await this.db()).from("quote_requests").upsert(
      {
        id: q.id,
        organization_id: q.organizationId,
        units: q.units,
        contact_name: q.contactName,
        email: q.email,
        phone: q.phone,
        message: q.message,
        status: q.status,
        created_at: q.createdAt,
      },
      { onConflict: "id" },
    );
    fail("quote_requests", error);
    return q;
  }
  async listQuoteRequests(organizationId?: string) {
    let q = (await this.db()).from("quote_requests").select("*").order("created_at", { ascending: false }).limit(1000);
    if (organizationId) q = q.eq("organization_id", organizationId);
    const { data, error } = await q;
    fail("quote_requests", error);
    return (data ?? []).map(toQuoteRequest);
  }

  // ---------- Avbestillingsregler ----------
  async listPolicySettings(organizationId: string) {
    const { data, error } = await (await this.db()).from("cancellation_policy_settings").select("property_id, policy_id").eq("organization_id", organizationId);
    fail("cancellation_policy_settings", error);
    return (data ?? []).map((r: Row) => ({ propertyId: r.property_id as string | null, policyId: r.policy_id as CancellationPolicyId }));
  }
  async savePolicySetting(organizationId: string, propertyId: string | null, policyId: CancellationPolicyId | null) {
    const db = await this.db();
    if (propertyId !== null && !UUID.test(propertyId)) throw new Error("Ukjent eiendom");
    // Delvise unike indekser kan ikke brukes med upsert: slett og sett inn.
    let del = db.from("cancellation_policy_settings").delete().eq("organization_id", organizationId);
    del = propertyId === null ? del.is("property_id", null) : del.eq("property_id", propertyId);
    const { error } = await del;
    fail("cancellation_policy_settings", error);
    if (policyId) {
      const { error: e2 } = await db.from("cancellation_policy_settings").insert({ organization_id: organizationId, property_id: propertyId, policy_id: policyId });
      fail("cancellation_policy_settings", e2);
    }
  }

  // ---------- Skadegebyr / depositum ----------
  async listProtectionSettings(organizationId: string) {
    const { data, error } = await (await this.db()).from("damage_protection_settings").select("*").eq("organization_id", organizationId);
    fail("damage_protection_settings", error);
    return (data ?? []).map(toProtection);
  }
  async deleteProtectionSetting(organizationId: string, propertyId: string | null) {
    let del = (await this.db()).from("damage_protection_settings").delete().eq("organization_id", organizationId);
    del = propertyId === null ? del.is("property_id", null) : del.eq("property_id", propertyId);
    const { error } = await del;
    fail("damage_protection_settings", error);
  }
  async saveProtectionSetting(s: DamageProtectionSetting) {
    if (s.propertyId !== null && !UUID.test(s.propertyId)) throw new Error("Ukjent eiendom");
    await this.deleteProtectionSetting(s.organizationId, s.propertyId);
    const { error } = await (await this.db()).from("damage_protection_settings").insert({
      organization_id: s.organizationId,
      property_id: s.propertyId,
      mode: s.mode,
      fee_minor: s.feeAmount,
      deposit_minor: s.depositAmount,
      hold_days_before: s.holdDaysBefore,
      release_days_after: s.releaseDaysAfter,
    });
    fail("damage_protection_settings", error);
    return s;
  }

  async saveDepositHold(h: DepositHold) {
    const { data, error } = await (await this.db())
      .from("deposit_holds")
      .upsert(
        {
          id: h.id,
          organization_id: h.organizationId,
          payment_id: uuidOrNull(h.paymentId),
          booking_id: uuidOrNull(h.bookingId),
          property_id: uuidOrNull(h.propertyId),
          status: h.status,
          currency: h.currency,
          amount_minor: h.amount,
          captured_minor: h.capturedAmount,
          capture_reason: h.captureReason,
          guest_name: h.guestName,
          property_name: h.propertyName,
          check_in: h.checkIn,
          check_out: h.checkOut,
          hold_on: h.holdOn,
          release_on: h.releaseOn,
          held_at: h.heldAt,
          stripe_customer_id: h.stripeCustomerId,
          stripe_payment_method_id: h.stripePaymentMethodId,
          stripe_payment_intent_id: h.stripePaymentIntentId,
          last_error: h.lastError,
          created_at: h.createdAt,
        },
        { onConflict: "id" },
      )
      .select("*")
      .single();
    fail("deposit_holds", error);
    return toHold(data);
  }
  async getDepositHold(id: string) {
    if (!UUID.test(id)) return null;
    const { data, error } = await (await this.db()).from("deposit_holds").select("*").eq("id", id).maybeSingle();
    fail("deposit_holds", error);
    return data ? toHold(data) : null;
  }
  async findDepositHoldByPayment(paymentId: string) {
    if (!UUID.test(paymentId)) return null;
    const { data, error } = await (await this.db()).from("deposit_holds").select("*").eq("payment_id", paymentId).maybeSingle();
    fail("deposit_holds", error);
    return data ? toHold(data) : null;
  }
  async listDepositHolds(organizationId: string) {
    const { data, error } = await (await this.db()).from("deposit_holds").select("*").eq("organization_id", organizationId).order("check_in").limit(1000);
    fail("deposit_holds", error);
    return (data ?? []).map(toHold);
  }
  async listOpenDepositHolds() {
    const { data, error } = await (await this.db()).from("deposit_holds").select("*").in("status", ["scheduled", "held"]).limit(2000);
    fail("deposit_holds", error);
    return (data ?? []).map(toHold);
  }
}
