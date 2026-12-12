/**
 * Midlertidige reservasjoner (hold) for direktebooking, og det vi må huske om bookingen:
 * når holdet utløper, gjestens språk, aksept av vilkår, avbestillingsregel og hvilke e-poster som er sendt.
 * Supabase-tabellen booking_holds når databasen er satt opp, ellers i minnet (demo).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { StayQuote } from "@/lib/billing/tax";
import type { GuestLang } from "@/lib/guest-lang";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { serviceStoreMode } from "@/lib/payments/persistence";
import { createAdminClient } from "@/lib/supabase/server";

/** Uten betaling innen dette frigis datoene. */
export const HOLD_MINUTES = 30;

export type HoldStatus = "active" | "confirmed" | "released" | "expired" | "refund_needed";
export type HoldMailFlag = "confirmationSentAt" | "hostNotifiedAt" | "refundAlertAt";

export interface HoldRecord {
  bookingId: string;
  bookingCode: string;
  organizationId: string;
  siteSlug: string;
  /** Enheten/eiendommen som er reservert. */
  listingId: string;
  checkIn: string;
  checkOut: string;
  status: HoldStatus;
  expiresAt: string;
  paymentId: string | null;
  guest: { name: string; email: string; phone?: string };
  guests: number;
  lang: GuestLang;
  ipHash: string | null;
  termsAcceptedAt: string;
  policyId: string;
  /** Øre. */
  total: number;
  paid: number;
  currency: string;
  quote: StayQuote | null;
  /** Hemmelig nøkkel for gjestens visning av oppholdet (/guide/<token>?b=<portalToken>). */
  portalToken: string;
  confirmationSentAt: string | null;
  hostNotifiedAt: string | null;
  refundAlertAt: string | null;
  createdAt: string;
}

export interface HoldFilter {
  listingId?: string;
  organizationId?: string;
  ipHash?: string;
  email?: string;
}

export interface HoldStore {
  create(h: HoldRecord): Promise<void>;
  get(bookingId: string): Promise<HoldRecord | null>;
  getByPortalToken(token: string): Promise<HoldRecord | null>;
  /** Hold som fortsatt gjelder (status active og ikke utløpt). */
  listActive(filter: HoldFilter, now?: Date): Promise<HoldRecord[]>;
  /** Ubetalte hold som har gått ut på tid, men ikke er ryddet ennå. */
  listExpired(now?: Date, listingId?: string): Promise<HoldRecord[]>;
  update(bookingId: string, patch: Partial<Pick<HoldRecord, "paymentId" | "paid" | "expiresAt">>): Promise<void>;
  /** Atomisk statusbytte. true bare for den ene kalleren som faktisk byttet. */
  transition(bookingId: string, from: HoldStatus[], to: HoldStatus): Promise<boolean>;
  /** Atomisk «jeg sender denne e-posten». true bare første gang. */
  claim(bookingId: string, flag: HoldMailFlag): Promise<boolean>;
  unclaim(bookingId: string, flag: HoldMailFlag): Promise<void>;
}

// ---------------------------------------------------------------------------
// Minne (demo og tester)
// ---------------------------------------------------------------------------

const g = globalThis as unknown as { __bookingHolds?: Map<string, HoldRecord> };

export class MemoryHoldStore implements HoldStore {
  private map = (g.__bookingHolds ??= new Map());
  async create(h: HoldRecord) {
    this.map.set(h.bookingId, { ...h });
  }
  async get(bookingId: string) {
    const h = this.map.get(bookingId);
    return h ? { ...h } : null;
  }
  async getByPortalToken(token: string) {
    for (const h of this.map.values()) if (h.portalToken === token) return { ...h };
    return null;
  }
  async listActive(f: HoldFilter, now = new Date()) {
    const t = now.toISOString();
    return [...this.map.values()]
      .filter(
        (h) =>
          h.status === "active" &&
          h.expiresAt > t &&
          (!f.listingId || h.listingId === f.listingId) &&
          (!f.organizationId || h.organizationId === f.organizationId) &&
          (!f.ipHash || h.ipHash === f.ipHash) &&
          (!f.email || h.guest.email.toLowerCase() === f.email.toLowerCase()),
      )
      .map((h) => ({ ...h }));
  }
  async listExpired(now = new Date(), listingId?: string) {
    const t = now.toISOString();
    return [...this.map.values()].filter((h) => h.status === "active" && h.expiresAt <= t && (!listingId || h.listingId === listingId)).map((h) => ({ ...h }));
  }
  async update(bookingId: string, patch: Partial<HoldRecord>) {
    const h = this.map.get(bookingId);
    if (h) Object.assign(h, patch);
  }
  async transition(bookingId: string, from: HoldStatus[], to: HoldStatus) {
    const h = this.map.get(bookingId);
    if (!h || !from.includes(h.status)) return false;
    h.status = to;
    return true;
  }
  async claim(bookingId: string, flag: HoldMailFlag) {
    const h = this.map.get(bookingId);
    if (!h || h[flag]) return false;
    h[flag] = new Date().toISOString();
    return true;
  }
  async unclaim(bookingId: string, flag: HoldMailFlag) {
    const h = this.map.get(bookingId);
    if (h) h[flag] = null;
  }
}

// ---------------------------------------------------------------------------
// Supabase (service role: gjesten er ikke innlogget)
// ---------------------------------------------------------------------------

interface Row {
  booking_id: string;
  booking_code: string;
  organization_id: string;
  site_slug: string;
  property_id: string;
  check_in: string;
  check_out: string;
  status: HoldStatus;
  expires_at: string;
  payment_id: string | null;
  guest_name: string;
  guest_email: string;
  guest_phone: string | null;
  guests: number;
  lang: string;
  ip_hash: string | null;
  terms_accepted_at: string;
  policy_id: string;
  total_minor: number;
  paid_minor: number;
  currency: string;
  quote: StayQuote | null;
  portal_token: string;
  confirmation_sent_at: string | null;
  host_notified_at: string | null;
  refund_alert_at: string | null;
  created_at: string;
}

const FLAG_COL: Record<HoldMailFlag, keyof Row> = {
  confirmationSentAt: "confirmation_sent_at",
  hostNotifiedAt: "host_notified_at",
  refundAlertAt: "refund_alert_at",
};

function fromRow(r: Row): HoldRecord {
  return {
    bookingId: r.booking_id,
    bookingCode: r.booking_code,
    organizationId: r.organization_id,
    siteSlug: r.site_slug,
    listingId: r.property_id,
    checkIn: r.check_in,
    checkOut: r.check_out,
    status: r.status,
    expiresAt: r.expires_at,
    paymentId: r.payment_id,
    guest: { name: r.guest_name, email: r.guest_email, phone: r.guest_phone ?? undefined },
    guests: r.guests,
    lang: r.lang as GuestLang,
    ipHash: r.ip_hash,
    termsAcceptedAt: r.terms_accepted_at,
    policyId: r.policy_id,
    total: Number(r.total_minor),
    paid: Number(r.paid_minor),
    currency: r.currency,
    quote: r.quote,
    portalToken: r.portal_token,
    confirmationSentAt: r.confirmation_sent_at,
    hostNotifiedAt: r.host_notified_at,
    refundAlertAt: r.refund_alert_at,
    createdAt: r.created_at,
  };
}

export class SupabaseHoldStore implements HoldStore {
  // booking_holds finnes ikke i de genererte typene ennå: utypet klient med lokale radtyper.
  constructor(private db: SupabaseClient) {}
  private t() {
    return this.db.from("booking_holds");
  }
  async create(h: HoldRecord) {
    const row: Row = {
      booking_id: h.bookingId,
      booking_code: h.bookingCode,
      organization_id: h.organizationId,
      site_slug: h.siteSlug,
      property_id: h.listingId,
      check_in: h.checkIn,
      check_out: h.checkOut,
      status: h.status,
      expires_at: h.expiresAt,
      payment_id: h.paymentId,
      guest_name: h.guest.name,
      guest_email: h.guest.email,
      guest_phone: h.guest.phone ?? null,
      guests: h.guests,
      lang: h.lang,
      ip_hash: h.ipHash,
      terms_accepted_at: h.termsAcceptedAt,
      policy_id: h.policyId,
      total_minor: h.total,
      paid_minor: h.paid,
      currency: h.currency,
      quote: h.quote,
      portal_token: h.portalToken,
      confirmation_sent_at: h.confirmationSentAt,
      host_notified_at: h.hostNotifiedAt,
      refund_alert_at: h.refundAlertAt,
      created_at: h.createdAt,
    };
    const { error } = await this.t().insert(row);
    if (error) throw new Error(`Kunne ikke lagre reservasjonen: ${error.message}`);
  }
  async get(bookingId: string) {
    const { data } = await this.t().select("*").eq("booking_id", bookingId).maybeSingle();
    return data ? fromRow(data as Row) : null;
  }
  async getByPortalToken(token: string) {
    const { data } = await this.t().select("*").eq("portal_token", token).maybeSingle();
    return data ? fromRow(data as Row) : null;
  }
  async listActive(f: HoldFilter, now = new Date()) {
    let q = this.t().select("*").eq("status", "active").gt("expires_at", now.toISOString());
    if (f.listingId) q = q.eq("property_id", f.listingId);
    if (f.organizationId) q = q.eq("organization_id", f.organizationId);
    if (f.ipHash) q = q.eq("ip_hash", f.ipHash);
    if (f.email) q = q.ilike("guest_email", f.email.replace(/[%_\\]/g, "\\$&"));
    const { data, error } = await q.limit(200);
    if (error) throw new Error(error.message);
    return ((data ?? []) as Row[]).map(fromRow);
  }
  async listExpired(now = new Date(), listingId?: string) {
    let q = this.t().select("*").eq("status", "active").lte("expires_at", now.toISOString());
    if (listingId) q = q.eq("property_id", listingId);
    const { data, error } = await q.limit(500);
    if (error) throw new Error(error.message);
    return ((data ?? []) as Row[]).map(fromRow);
  }
  async update(bookingId: string, patch: Partial<Pick<HoldRecord, "paymentId" | "paid" | "expiresAt">>) {
    const row: Partial<Row> = {};
    if (patch.paymentId !== undefined) row.payment_id = patch.paymentId;
    if (patch.paid !== undefined) row.paid_minor = patch.paid;
    if (patch.expiresAt !== undefined) row.expires_at = patch.expiresAt;
    const { error } = await this.t().update(row).eq("booking_id", bookingId);
    if (error) throw new Error(error.message);
  }
  async transition(bookingId: string, from: HoldStatus[], to: HoldStatus) {
    const { data, error } = await this.t().update({ status: to }).eq("booking_id", bookingId).in("status", from).select("booking_id");
    if (error) throw new Error(error.message);
    return (data ?? []).length > 0;
  }
  async claim(bookingId: string, flag: HoldMailFlag) {
    const col = FLAG_COL[flag];
    const { data, error } = await this.t().update({ [col]: new Date().toISOString() }).eq("booking_id", bookingId).is(col, null).select("booking_id");
    if (error) throw new Error(error.message);
    return (data ?? []).length > 0;
  }
  async unclaim(bookingId: string, flag: HoldMailFlag) {
    await this.t().update({ [FLAG_COL[flag]]: null }).eq("booking_id", bookingId);
  }
}

/** Samme vilkår som getPublicRepo(): live krever service role-nøkkelen. */
export function holdsAreLive() {
  return isSupabaseConfigured && !!process.env.SUPABASE_SERVICE_ROLE_KEY;
}

let memory: MemoryHoldStore | null = null;

export function getHoldStore(): HoldStore {
  // Kaster i produksjon hvis Supabase er satt opp uten service role-nøkkel: aldri reservasjoner i minnet der.
  if (serviceStoreMode("booking", "Reservasjoner") !== "live") return (memory ??= new MemoryHoldStore());
  return new SupabaseHoldStore(createAdminClient() as unknown as SupabaseClient);
}
