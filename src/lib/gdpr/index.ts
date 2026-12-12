/**
 * Innsyn (eksport) og sletting (anonymisering) av gjestedata, og eksport av hele organisasjonen.
 * Bare eier og administrator. Hver handling logges i gdpr_requests.
 *
 * Live: leser via getRepo() (RLS), anonymiserer med databasefunksjonen gdpr_anonymize_guest
 * (én transaksjon, se supabase/migrations/20261213020000_gdpr.sql).
 * Demo: alt i minnet, nullstilles ved omstart.
 */
import "server-only";

import { getCurrentOrg } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { reportError } from "@/lib/observability";
import { DEMO_ORG_ID, getPaymentStore } from "@/lib/payments/store";
import type { Payment } from "@/lib/payments/types";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { activeStays, ANON_NAME, buildGuestExport, ERASED_MESSAGE, isAnonymized, paymentsForGuest, type GuestExport } from "./export";
import { listGdprRequests, logGdprRequest } from "./store";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyDb = SupabaseClient<any, any, any>;

export class GdprError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface GdprContext {
  mode: "demo" | "live";
  organization: { id: string; name: string };
  actor: { id: string | null; email: string | null };
  /** Brukerens egen klient (RLS). Null i demomodus. */
  db: AnyDb | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Hvem spør? Kaster GdprError (401/403) når brukeren ikke er innlogget eller ikke er eier/admin. */
export async function requireGdprContext(): Promise<GdprContext> {
  if (!isSupabaseConfigured) {
    return { mode: "demo", organization: { id: DEMO_ORG_ID, name: "Demo" }, actor: { id: null, email: null }, db: null };
  }
  const org = await getCurrentOrg();
  if (!org) throw new GdprError(401, "unauthorized", "Du må være innlogget.");
  if (org.role !== "owner" && org.role !== "admin") {
    throw new GdprError(403, "forbidden", "Bare eier og administrator kan eksportere eller slette gjestedata.");
  }
  const db = (await createClient()) as unknown as AnyDb;
  return { mode: "live", organization: { id: org.organization.id, name: org.organization.name }, actor: { id: org.user.id, email: org.user.email }, db };
}

async function orgPayments(ctx: GdprContext): Promise<Payment[]> {
  try {
    return await getPaymentStore().listPayments(ctx.organization.id);
  } catch (err) {
    // Eksporten skal ikke stoppe om betalingslageret er nede, men det skal synes.
    reportError(err, { area: "other", where: "gdpr.payments" });
    return [];
  }
}

/** Alt vi har om gjesten, som et JSON-objekt. Logges. */
export async function exportGuest(ctx: GdprContext, guestId: string): Promise<GuestExport> {
  if (ctx.mode === "live" && !UUID.test(guestId)) throw new GdprError(404, "not_found", "Fant ikke gjesten.");
  const repo = await getRepo();
  const [guests, bookings, conversations, reviews, properties, payments] = await Promise.all([
    repo.listGuests(),
    repo.listBookings(),
    repo.listConversations(),
    repo.listReviews(),
    repo.listProperties(),
    orgPayments(ctx),
  ]);
  const guest = guests.find((x) => x.id === guestId);
  if (!guest) throw new GdprError(404, "not_found", "Fant ikke gjesten.");

  // Felt som ikke er med i datalagets Guest (notater, by, fødselsdato, samtykke).
  let extra: Record<string, unknown> | null = null;
  if (ctx.db) {
    const { data } = await ctx.db
      .from("guests")
      .select("city, date_of_birth, notes, marketing_consent, is_blocked, created_at, updated_at")
      .eq("organization_id", ctx.organization.id)
      .eq("id", guestId)
      .maybeSingle();
    extra = data ?? null;
  }

  const out = buildGuestExport({ guest, extra, bookings, conversations, payments, reviews, properties, organization: ctx.organization, exportedAt: new Date() });
  await logGdprRequest(ctx.db, {
    organizationId: ctx.organization.id,
    kind: "guest_export",
    guestId: ctx.mode === "live" ? guestId : null,
    requestedBy: ctx.actor.id,
    requestedByEmail: ctx.actor.email,
    details: { bookings: out.bookings.length, conversations: out.conversations.length, payments: out.payments.length, ...(ctx.mode === "demo" ? { demoGuestId: guestId } : {}) },
  });
  return out;
}

export interface AnonymizeResult {
  bookings: number;
  conversations: number;
  messages: number;
  payments: number;
}

/**
 * Fjerner navn, kontaktopplysninger, notater og meldingsinnhold. Bookinger og beløp beholdes.
 * Avvises (409) når gjesten har et pågående eller kommende opphold.
 */
export async function anonymizeGuest(ctx: GdprContext, guestId: string): Promise<AnonymizeResult> {
  if (ctx.mode === "live" && !UUID.test(guestId)) throw new GdprError(404, "not_found", "Fant ikke gjesten.");

  if (ctx.db) {
    const { data, error } = await ctx.db.rpc("gdpr_anonymize_guest", { p_guest: guestId });
    if (error) {
      if (error.code === "P0002") throw new GdprError(404, "not_found", "Fant ikke gjesten.");
      if (error.code === "42501") throw new GdprError(403, "forbidden", "Bare eier og administrator kan slette gjestedata.");
      if (error.hint === "active_booking" || /kommende opphold/.test(error.message)) throw new GdprError(409, "active_booking", ACTIVE_BOOKING_MESSAGE);
      reportError(new Error(`gdpr_anonymize_guest: ${error.code ?? ""} ${error.message}`), { area: "other", where: "gdpr.anonymize" });
      throw new GdprError(500, "failed", "Kunne ikke anonymisere gjesten. Ingenting er endret.");
    }
    const r = (data ?? {}) as Partial<AnonymizeResult>;
    return { bookings: r.bookings ?? 0, conversations: r.conversations ?? 0, messages: r.messages ?? 0, payments: r.payments ?? 0 };
  }

  // Demomodus
  const repo = await getRepo();
  const [guests, bookings] = await Promise.all([repo.listGuests(), repo.listBookings()]);
  const guest = guests.find((x) => x.id === guestId);
  if (!guest) throw new GdprError(404, "not_found", "Fant ikke gjesten.");
  if (activeStays(bookings, guestId, new Date()).length > 0) throw new GdprError(409, "active_booking", ACTIVE_BOOKING_MESSAGE);
  const mine = bookings.filter((b) => b.guestId === guestId);
  await repo.upsertGuest({ id: guestId, name: ANON_NAME, email: "", phone: "" });
  const scrubbed = scrubDemo(guestId, mine.map((b) => b.id));
  // Betalinger: navn og kontaktopplysninger fjernes, beløp beholdes.
  try {
    const store = getPaymentStore();
    for (const p of paymentsForGuest(await store.listPayments(ctx.organization.id), guest, mine.map((b) => b.id))) {
      await store.savePayment({ ...p, guest: { name: ANON_NAME } });
      scrubbed.payments += 1;
    }
  } catch (err) {
    reportError(err, { area: "other", where: "gdpr.demo-payments" });
  }
  await logGdprRequest(null, {
    organizationId: ctx.organization.id,
    kind: "guest_erase",
    guestId: null,
    requestedBy: null,
    requestedByEmail: null,
    details: { demoGuestId: guestId, bookings: mine.length, ...scrubbed },
  });
  return { bookings: mine.length, ...scrubbed };
}

const ACTIVE_BOOKING_MESSAGE =
  "Gjesten har et pågående eller kommende opphold. Opplysningene trengs for å gjennomføre oppholdet. Avbestill bookingen, eller vent til oppholdet er over.";

/**
 * Demodata i minnet har ingen metode for å tømme meldinger, notater og merker. Vi rydder derfor
 * direkte i demotilstanden (samme globale objekter som DemoRepo og betalingslageret bruker).
 */
function scrubDemo(guestId: string, bookingIds: string[]): { conversations: number; messages: number; payments: number } {
  const out = { conversations: 0, messages: 0, payments: 0 };
  type DemoShape = {
    guests?: { id: string; tags?: string[]; rating?: number }[];
    bookings?: { id: string; notes?: string }[];
    conversations?: { guestId?: string; bookingId?: string; topic?: string; messages?: { text: string; translated?: string }[] }[];
  };
  const demo = (globalThis as unknown as { __fjordlyDemo?: DemoShape }).__fjordlyDemo;
  if (!demo) return out;
  const g = demo.guests?.find((x) => x.id === guestId);
  if (g) {
    g.tags = [];
    delete g.rating;
  }
  for (const b of demo.bookings ?? []) if (bookingIds.includes(b.id)) delete b.notes;
  for (const c of demo.conversations ?? []) {
    if (c.guestId !== guestId && !(c.bookingId && bookingIds.includes(c.bookingId))) continue;
    out.conversations += 1;
    c.topic = "";
    for (const m of c.messages ?? []) {
      m.text = ERASED_MESSAGE;
      delete m.translated;
      out.messages += 1;
    }
  }
  return out;
}

/** Alt organisasjonen har lagret, som ett JSON-objekt (dataportabilitet og flytting). Logges. */
export async function exportOrganization(ctx: GdprContext) {
  const repo = await getRepo();
  const [snap, payments, requests] = await Promise.all([repo.snapshot(), orgPayments(ctx), listGdprRequests(ctx.db, ctx.organization.id).catch(() => [])]);
  const out = {
    format: "organisasjonseksport-v1",
    exportedAt: new Date().toISOString(),
    organization: { id: snap.org.id, name: snap.org.name, slug: snap.org.slug, currency: snap.org.currency },
    properties: snap.properties,
    guests: snap.guests,
    bookings: snap.bookings,
    conversations: snap.conversations,
    tasks: snap.tasks,
    reviews: snap.reviews,
    expenses: snap.expenses,
    team: snap.team,
    calendar: snap.calendar,
    payments,
    gdprRequests: requests,
  };
  await logGdprRequest(ctx.db, {
    organizationId: ctx.organization.id,
    kind: "org_export",
    guestId: null,
    requestedBy: ctx.actor.id,
    requestedByEmail: ctx.actor.email,
    details: { guests: snap.guests.length, bookings: snap.bookings.length, properties: snap.properties.length },
  });
  return out;
}

export { ANON_NAME, isAnonymized };
