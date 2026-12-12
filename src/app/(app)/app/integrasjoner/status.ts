import "server-only";

/**
 * Ekte status for integrasjonssiden. Hver sjekk leser faktisk oppsett (database eller
 * miljøvariabler). Feiler en sjekk, vises «Ikke satt opp» i stedet for å gjette.
 */
import { isAiConfigured } from "@/lib/ai/client";
import { getCurrentOrg } from "@/lib/auth";
import { readChannelConfig } from "@/lib/channels/config";
import { emailProvider } from "@/lib/email";
import { stripeConfig } from "@/lib/payments/config";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/** connected = virker nå. action = må settes opp av brukeren. off = ikke satt opp hos oss. demo = demomodus. */
export type IntegrationState = "connected" | "action" | "off" | "demo";

export interface IntegrationStatus {
  state: IntegrationState;
  /** Kort, konkret statuslinje på norsk. */
  detail: string;
}

export type IntegrationStatuses = Record<"stripe" | "ical" | "channex" | "email" | "ai" | "seam" | "nuki", IntegrationStatus>;

const off = (detail: string): IntegrationStatus => ({ state: "off", detail });

export async function integrationStatuses(): Promise<IntegrationStatuses> {
  const stripeKeys = stripeConfig();
  const channex = readChannelConfig().channex;
  const email = emailProvider();

  // Det som bare avhenger av serveroppsett.
  const base = {
    channex: channex.enabled ? { state: "connected" as const, detail: "API-nøkkel er satt opp. Koble eiendommer under Kanaler." } : off("Kommer snart. Kalendersynk (iCal) brukes inntil videre."),
    email: email === "demo" ? off("E-postleverandør er ikke satt opp. E-post til gjester sendes ikke.") : { state: "connected" as const, detail: `Sender via ${email === "resend" ? "Resend" : "Postmark"}.` },
    ai: isAiConfigured() ? { state: "connected" as const, detail: "AI-nøkkel er satt opp." } : off("AI-nøkkel er ikke satt opp. Svarutkast og AI-forslag er ikke tilgjengelige."),
    seam: process.env.SEAM_API_KEY ? { state: "connected" as const, detail: "API-nøkkel er satt opp. Legg til låser under Smartlås." } : off("Ikke satt opp."),
    nuki: process.env.NUKI_API_TOKEN ? { state: "connected" as const, detail: "API-nøkkel er satt opp. Legg til låser under Smartlås." } : off("Ikke satt opp."),
  };

  if (!isSupabaseConfigured) {
    const demo: IntegrationStatus = { state: "demo", detail: "Demomodus: ingenting er koblet til." };
    return { ...base, stripe: demo, ical: demo };
  }

  let stripe: IntegrationStatus = stripeKeys.enabled ? { state: "action", detail: "Ikke koblet til. Koble Stripe-kontoen din for å ta betalt med kort." } : off("Stripe er ikke satt opp på serveren ennå.");
  let ical: IntegrationStatus = { state: "action", detail: "Ingen kalendere er koblet til ennå." };
  try {
    const org = await getCurrentOrg();
    if (org) {
      // Tabellene er ikke i de genererte typene.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const db = (await createClient()) as any;
      const [account, connections] = await Promise.all([
        db.from("payment_accounts").select("stripe_account_id, stripe_charges_enabled").eq("organization_id", org.organization.id).maybeSingle(),
        db.from("channel_connections").select("enabled, last_synced_at, last_error").eq("organization_id", org.organization.id).eq("provider", "ical"),
      ]);
      if (stripeKeys.enabled && account.data?.stripe_account_id) {
        stripe = account.data.stripe_charges_enabled
          ? { state: "connected", detail: stripeKeys.testMode ? "Koblet til (testmodus)." : "Koblet til. Du kan ta betalt med kort." }
          : { state: "action", detail: "Stripe venter på opplysninger fra deg før du kan ta betalt." };
      }
      const rows = ((connections.data ?? []) as { enabled: boolean; last_synced_at: string | null; last_error: string | null }[]).filter((r) => r.enabled);
      if (rows.length) {
        const failed = rows.filter((r) => r.last_error).length;
        ical = failed
          ? { state: "action", detail: `${failed} av ${rows.length} ${rows.length === 1 ? "kalender" : "kalendere"} feilet ved siste synk.` }
          : { state: "connected", detail: `${rows.length} ${rows.length === 1 ? "kalender" : "kalendere"} koblet til.` };
      }
    }
  } catch {
    // Behold «ikke koblet til» hvis oppslaget feiler.
  }
  return { ...base, stripe, ical };
}
