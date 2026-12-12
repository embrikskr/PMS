import "server-only";

/**
 * Ekte status for integrasjonssiden. Hver sjekk leser faktisk oppsett (database eller
 * miljøvariabler). Feiler en sjekk, vises «Ikke satt opp» i stedet for å gjette.
 */
import { isAiConfigured } from "@/lib/ai/client";
import { getCurrentOrg } from "@/lib/auth";
import { readChannelConfig } from "@/lib/channels/config";
import { emailProvider } from "@/lib/email";
import type { IntegrationDetail } from "@/i18n/messages/app/integrations";
import { stripeConfig } from "@/lib/payments/config";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/** connected = virker nå. action = må settes opp av brukeren. off = ikke satt opp hos oss. demo = demomodus. */
export type IntegrationState = "connected" | "action" | "off" | "demo";

export interface IntegrationStatus {
  state: IntegrationState;
  /** Kort, konkret statuslinje som kode. Siden oversetter den med integrationDetailText(). */
  detail: IntegrationDetail;
}

export type IntegrationStatuses = Record<"stripe" | "ical" | "channex" | "email" | "ai" | "seam" | "nuki", IntegrationStatus>;

const off = (code: "channex_soon" | "email_off" | "ai_off" | "not_set_up" | "stripe_server_off"): IntegrationStatus => ({ state: "off", detail: { code } });
const on = (detail: IntegrationDetail): IntegrationStatus => ({ state: "connected", detail });
const action = (detail: IntegrationDetail): IntegrationStatus => ({ state: "action", detail });

export async function integrationStatuses(): Promise<IntegrationStatuses> {
  const stripeKeys = stripeConfig();
  const channex = readChannelConfig().channex;
  const email = emailProvider();

  // Det som bare avhenger av serveroppsett.
  const base = {
    channex: channex.enabled ? on({ code: "channex_on" }) : off("channex_soon"),
    email: email === "demo" ? off("email_off") : on({ code: "email_on", provider: email === "resend" ? "Resend" : "Postmark" }),
    ai: isAiConfigured() ? on({ code: "ai_on" }) : off("ai_off"),
    seam: process.env.SEAM_API_KEY ? on({ code: "lock_on" }) : off("not_set_up"),
    nuki: process.env.NUKI_API_TOKEN ? on({ code: "lock_on" }) : off("not_set_up"),
  };

  if (!isSupabaseConfigured) {
    const demo: IntegrationStatus = { state: "demo", detail: { code: "demo" } };
    return { ...base, stripe: demo, ical: demo };
  }

  let stripe: IntegrationStatus = stripeKeys.enabled ? action({ code: "stripe_connect" }) : off("stripe_server_off");
  let ical: IntegrationStatus = action({ code: "ical_none" });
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
          ? on({ code: stripeKeys.testMode ? "stripe_test" : "stripe_on" })
          : action({ code: "stripe_pending" });
      }
      const rows = ((connections.data ?? []) as { enabled: boolean; last_synced_at: string | null; last_error: string | null }[]).filter((r) => r.enabled);
      if (rows.length) {
        const failed = rows.filter((r) => r.last_error).length;
        ical = failed
          ? action({ code: "ical_failed", failed, total: rows.length })
          : on({ code: "ical_ok", total: rows.length });
      }
    }
  } catch {
    // Behold «ikke koblet til» hvis oppslaget feiler.
  }
  return { ...base, stripe, ical };
}
