import { timingSafeEqual } from "node:crypto";

export type ChannexWebhookEvent =
  | "booking"
  | "booking_new"
  | "booking_modification"
  | "booking_cancellation"
  | (string & {});

export interface ChannexWebhook {
  event: ChannexWebhookEvent;
  propertyId: string | null;
  /** Satt for booking-hendelser; hent revisjonen og ack den etter lagring. */
  revisionId: string | null;
  payload: Record<string, unknown>;
  isBookingEvent: boolean;
}

/** Tolker body fra Channex webhook (event, property_id, payload). */
export function parseChannexWebhook(body: unknown): ChannexWebhook {
  if (!body || typeof body !== "object") throw new Error("Ugyldig webhook-body");
  const b = body as Record<string, unknown>;
  const event = String(b.event ?? "");
  if (!event) throw new Error("Webhook mangler event");
  const payload = (b.payload && typeof b.payload === "object" ? b.payload : {}) as Record<string, unknown>;
  const propertyId = (b.property_id ?? payload.property_id ?? null) as string | null;
  const revisionId = (payload.booking_revision_id ?? payload.revision_id ?? null) as string | null;
  return {
    event,
    propertyId: propertyId ? String(propertyId) : null,
    revisionId: revisionId ? String(revisionId) : null,
    payload,
    isBookingEvent: event === "booking" || event.startsWith("booking_"),
  };
}

/**
 * Sjekker hemmeligheten vi har satt som egendefinert header på webhooken
 * i Channex (verdien er CHANNEX_WEBHOOK_SECRET).
 */
export function verifyWebhookSecret(headerValue: string | null | undefined, expected: string): boolean {
  if (!headerValue || !expected) return false;
  const a = Buffer.from(headerValue);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
