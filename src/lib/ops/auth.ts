/**
 * Hvilken organisasjon gjelder forespørselen, for driftsidene (oppgaver, smartlås, hytte)?
 * Demo (uten Supabase): fast demo-organisasjon. Ellers: innlogget brukers aktive organisasjon,
 * og bare ledere (eier, admin, driftsansvarlig) slipper til.
 */
import { UnauthorizedError } from "@/lib/payments/auth";
import { can, type Permission } from "@/lib/permissions";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { DEMO_ORG_ID } from "./source";

export interface OpsOrg {
  orgId: string;
  orgName: string;
  demo: boolean;
}

/**
 * Standard: bare ledere. Med `permission` slipper alle roller som har tillatelsen inn
 * (f.eks. "cabin.view" for lesing av hyttedrift, som personale også har).
 */
export async function requireOpsOrg(opts: { permission?: Permission } = {}): Promise<OpsOrg> {
  if (!isSupabaseConfigured) return { orgId: DEMO_ORG_ID, orgName: "Demo", demo: true };
  const { getCurrentOrg, canManage } = await import("@/lib/auth");
  const current = await getCurrentOrg();
  if (!current) throw new UnauthorizedError("Ikke innlogget");
  if (opts.permission ? !can(current.role, opts.permission) : !canManage(current.role)) {
    const err = new UnauthorizedError("Du har ikke tilgang til dette");
    err.status = 403;
    throw err;
  }
  return { orgId: current.organization.id, orgName: current.organization.name, demo: false };
}

/** For sider: sender til innlogging i stedet for å kaste. */
export async function requireOpsOrgForPage(): Promise<OpsOrg> {
  try {
    return await requireOpsOrg();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      const { redirect } = await import("next/navigation");
      redirect(err.status === 403 ? "/app" : "/logg-inn");
    }
    throw err;
  }
}

/** Alle organisasjoner cron skal gå gjennom. Demo: bare demo-organisasjonen. */
export async function listOrgIds(): Promise<string[]> {
  if (!isSupabaseConfigured) return [DEMO_ORG_ID];
  const { createAdminClient } = await import("@/lib/supabase/server");
  const { data, error } = await createAdminClient().from("organizations").select("id").limit(5000);
  if (error) throw new Error(`Kunne ikke hente organisasjoner: ${error.message}`);
  return (data ?? []).map((r) => r.id);
}
