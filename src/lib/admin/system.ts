import "server-only";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/server";
import { ownerEmails } from "./owner";

/**
 * Systemstatus for Northguest-admin: hva som er satt opp i Vercel og databasen, og hva som mangler.
 * Leser bare om verdiene finnes, aldri selve verdiene.
 */

export type CheckLevel = "required" | "recommended" | "later";

export interface SystemCheck {
  id: string;
  group: string;
  label: string;
  ok: boolean;
  level: CheckLevel;
  /** Kort forklaring på hva som skjer når den mangler, og hva som må gjøres. */
  hint: string;
  /** Ekstra opplysning når den er ok (f.eks. tidspunkt). */
  detail?: string;
}

const has = (...names: string[]) => names.every((n) => (process.env[n] ?? "").trim().length > 0);
const anyOf = (...names: string[]) => names.some((n) => (process.env[n] ?? "").trim().length > 0);

/** Sjekker som bare ser på miljøvariabler. Ren funksjon av process.env (for tester). */
export function envChecks(): SystemCheck[] {
  return [
    { id: "supabase", group: "Database og innlogging", label: "Supabase koblet til", ok: has("NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"), level: "required", hint: "Uten den kjører appen som demo og ingen kan logge inn." },
    { id: "service", group: "Database og innlogging", label: "Servernøkkel (service role)", ok: has("SUPABASE_SERVICE_ROLE_KEY"), level: "required", hint: "Trengs for forespørsler, kunder i admin, betalinger og synk." },
    { id: "owner", group: "Database og innlogging", label: "Din e-post i OWNER_EMAILS", ok: ownerEmails().length > 0, level: "required", hint: "Gir deg tilgang til admin med vanlig konto." },
    { id: "links", group: "Database og innlogging", label: "Hemmelighet for tilgangslenker", ok: anyOf("SIGNUP_LINK_SECRET", "FJORDLY_ADMIN_TOKEN"), level: "required", hint: "SIGNUP_LINK_SECRET (minst 24 tegn). Uten den kan du ikke gi nye kunder tilgang." },
    { id: "rolecookie", group: "Database og innlogging", label: "ROLE_COOKIE_SECRET", ok: has("ROLE_COOKIE_SECRET"), level: "recommended", hint: "Gjør appen raskere (rollen huskes i 5 minutter)." },
    { id: "site", group: "Database og innlogging", label: "Adressen til nettsiden", ok: has("NEXT_PUBLIC_SITE_URL"), level: "required", hint: "NEXT_PUBLIC_SITE_URL=https://northguest.com. Brukes i lenker i e-post." },
    { id: "resend", group: "E-post", label: "E-posttjeneste (Resend)", ok: anyOf("RESEND_API_KEY", "POSTMARK_SERVER_TOKEN"), level: "required", hint: "Uten den sendes ingen e-post: ikke tilgangslenker, passord eller varsler." },
    { id: "from", group: "E-post", label: "Avsender (EMAIL_FROM)", ok: has("EMAIL_FROM"), level: "required", hint: "F.eks. Northguest <hei@northguest.com>, med domenet bekreftet i Resend." },
    { id: "leads", group: "E-post", label: "Varsel om nye forespørsler (LEADS_EMAIL)", ok: has("LEADS_EMAIL"), level: "recommended", hint: "Din e-post. Da får du beskjed med en gang noen fyller ut et skjema." },
    { id: "stripe", group: "Betaling", label: "Stripe", ok: has("STRIPE_SECRET_KEY"), level: "required", hint: "Trengs for at kundene kan betale abonnement og ta kortbetaling." },
    { id: "stripehook", group: "Betaling", label: "Stripe webhook", ok: has("STRIPE_WEBHOOK_SECRET"), level: "required", hint: "Uten den får vi ikke vite når en kunde har betalt." },
    { id: "connecthook", group: "Betaling", label: "Stripe Connect webhook", ok: has("STRIPE_CONNECT_WEBHOOK_SECRET"), level: "recommended", hint: "For kortbetaling fra gjester på direktebookinger." },
    { id: "ai", group: "Polaris AI", label: "Claude-nøkkel (ANTHROPIC_API_KEY)", ok: has("ANTHROPIC_API_KEY"), level: "required", hint: "Uten den svarer ikke Polaris AI, og prisene justeres ikke automatisk." },
    { id: "cron", group: "Bakgrunnsjobber", label: "CRON_SECRET", ok: has("CRON_SECRET"), level: "required", hint: "Synk av kalendere, automatiske meldinger, priser og påminnelser kjører med denne." },
    { id: "alerts", group: "Varsler om feil", label: "Feilvarsler (ALERT_EMAIL eller Sentry)", ok: anyOf("ALERT_EMAIL", "ALERT_WEBHOOK_URL", "SENTRY_DSN"), level: "recommended", hint: "Så du får vite om noe går galt hos en kunde." },
    { id: "company", group: "Firma", label: "Firmaopplysninger", ok: has("NEXT_PUBLIC_COMPANY_ORGNR", "NEXT_PUBLIC_COMPANY_ADDRESS"), level: "later", hint: "Vises i vilkår og på fakturaer. Har standardverdier i koden." },
    { id: "domains", group: "Kundenes nettsider", label: "Egne domener for kunder (Vercel API)", ok: has("VERCEL_API_TOKEN", "VERCEL_PROJECT_ID"), level: "later", hint: "Trengs først når en kunde vil ha sin egen bookingside på eget domene." },
    { id: "locks", group: "Smartlås", label: "Smartlås (Seam eller Nuki)", ok: anyOf("SEAM_API_KEY", "NUKI_API_TOKEN"), level: "later", hint: "Trengs først når en kunde har smartlås." },
  ];
}

/** Sjekker mot databasen: nås den, er siste SQL kjørt, og går synken. */
async function dbChecks(): Promise<SystemCheck[]> {
  if (!isSupabaseConfigured || !process.env.SUPABASE_SERVICE_ROLE_KEY) return [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const c = createAdminClient() as any;
  const out: SystemCheck[] = [];
  const ping = await c.from("organizations").select("id", { count: "exact", head: true });
  out.push({ id: "db", group: "Database og innlogging", label: "Databasen svarer", ok: !ping.error, level: "required", hint: ping.error ? `Feil: ${ping.error.message}` : "" });
  if (ping.error) return out;
  const note = await c.from("leads").select("note").limit(1);
  out.push({ id: "sql-admin", group: "Database og innlogging", label: "Siste SQL kjørt (admin_leads)", ok: !note.error, level: "required", hint: "Kjør admin-foresporsler.sql i Supabase. Uten den lagres ikke status og notat på forespørsler." });
  const sync = await c.from("channel_sync_runs").select("finished_at, ok").order("finished_at", { ascending: false }).limit(1);
  const conns = await c.from("channel_connections").select("id", { count: "exact", head: true }).eq("enabled", true);
  const last = (sync.data?.[0] as { finished_at: string; ok: boolean } | undefined) ?? null;
  if ((conns.count ?? 0) > 0) {
    const fresh = last ? Date.now() - new Date(last.finished_at).getTime() < 6 * 3600e3 : false;
    out.push({
      id: "sync",
      group: "Bakgrunnsjobber",
      label: "Kalendersynk har kjørt siste 6 timer",
      ok: fresh,
      level: "required",
      hint: last ? `Sist kjørt ${new Date(last.finished_at).toLocaleString("nb-NO", { timeZone: "Europe/Oslo" })}. Sjekk at cron er satt opp.` : "Har aldri kjørt. Sjekk at cron er satt opp.",
      detail: last ? new Date(last.finished_at).toLocaleString("nb-NO", { timeZone: "Europe/Oslo" }) : undefined,
    });
  }
  return out;
}

export async function systemChecks(): Promise<SystemCheck[]> {
  const db = await dbChecks().catch((err): SystemCheck[] => [
    { id: "db", group: "Database og innlogging", label: "Databasen svarer", ok: false, level: "required", hint: err instanceof Error ? err.message : "Ukjent feil" },
  ]);
  return [...envChecks(), ...db];
}

/** Antall påkrevde ting som mangler (til menyen). */
export function missingRequired(checks: SystemCheck[]): number {
  return checks.filter((c) => !c.ok && c.level === "required").length;
}
