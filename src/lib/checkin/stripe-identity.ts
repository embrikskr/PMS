/**
 * ID-sjekk med Stripe Identity: pass, førerkort eller nasjonalt ID-kort, pluss selfie som
 * sammenlignes med bildet på dokumentet. Gjesten sendes til Stripes egen side (url på
 * VerificationSession) og kommer tilbake til /innsjekk/[token].
 *
 * Vi henter navnet fra dokumentet bare for å sammenligne med bookingen, og lagrer bare
 * resultatet (ja/nei). Etter oppholdet slettes dokumentbildene hos Stripe (redact).
 * Uten STRIPE_SECRET_KEY brukes en demo som lar deg godkjenne lokalt.
 */
import { namesMatch } from "@/lib/identity/match";
import { demoAuthAllowed } from "@/lib/demo-mode";
import { stripeConfig } from "@/lib/payments/config";
import { getStripe } from "@/lib/payments/stripe";
import type { IdCheckStatus } from "./types";

export const isIdDemo = () => !stripeConfig().enabled;
export const idDemoAllowed = () => isIdDemo() && demoAuthAllowed();

export interface IdSessionResult {
  status: IdCheckStatus;
  nameMatches: boolean | null;
  /** Stripes feilkode når gjesten må prøve igjen. */
  error: string | null;
}

export interface IdProvider {
  create(input: { checkinId: string; organizationId: string; bookingId: string; email?: string; returnUrl: string }): Promise<{ sessionId: string; url: string }>;
  /** Henter fersk status. expectedName brukes bare til sammenligning og lagres ikke. */
  check(sessionId: string, expectedName: string): Promise<IdSessionResult>;
  redact(sessionId: string): Promise<void>;
}

const stripeProvider: IdProvider = {
  async create(input) {
    const s = await getStripe().identity.verificationSessions.create(
      {
        type: "document",
        options: {
          document: {
            allowed_types: ["passport", "driving_license", "id_card"],
            require_matching_selfie: true,
            require_live_capture: true,
          },
        },
        client_reference_id: input.checkinId,
        metadata: { northguest_checkin_id: input.checkinId, organization_id: input.organizationId, booking_id: input.bookingId },
        ...(input.email ? { provided_details: { email: input.email } } : {}),
        return_url: input.returnUrl,
      },
      { idempotencyKey: `idv-${input.checkinId}-${Math.floor(Date.now() / 60_000)}` },
    );
    if (!s.url) throw new Error("Stripe ga ingen lenke til ID-sjekken");
    return { sessionId: s.id, url: s.url };
  },
  async check(sessionId, expectedName) {
    const s = await getStripe().identity.verificationSessions.retrieve(sessionId, { expand: ["verified_outputs"] });
    if (s.status === "verified") {
      const o = s.verified_outputs;
      const docName = [o?.first_name, o?.last_name].filter(Boolean).join(" ");
      return { status: "verified", nameMatches: docName && expectedName ? namesMatch(expectedName, docName) : null, error: null };
    }
    if (s.status === "processing") return { status: "processing", nameMatches: null, error: null };
    if (s.status === "canceled") return { status: "failed", nameMatches: null, error: "canceled" };
    // requires_input: gjesten avbrøt, eller dokumentet/selfien ble ikke godkjent.
    return { status: s.last_error ? "failed" : "pending", nameMatches: null, error: s.last_error?.code ?? null };
  },
  async redact(sessionId) {
    await getStripe().identity.verificationSessions.redact(sessionId);
  },
};

/** Demo: «Stripe» er en side hos oss med Godkjenn/Avbryt. Navnet regnes som likt. */
const demoProvider: IdProvider = {
  async create(input) {
    return { sessionId: `vs_demo_${input.checkinId.replace(/-/g, "").slice(0, 16)}`, url: `${input.returnUrl.replace(/\?.*$/, "")}/demo-id` };
  },
  async check() {
    // Demo-status settes direkte av demo-siden (completeDemoId), aldri her.
    return { status: "pending", nameMatches: null, error: null };
  },
  async redact() {},
};

export function idProvider(): IdProvider {
  return isIdDemo() ? demoProvider : stripeProvider;
}
