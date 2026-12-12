/**
 * Hvilken organisasjon gjelder forespørselen? Med Supabase satt opp hentes den fra innlogget
 * brukers sesjon (aktiv organisasjon), og endringer krever leder-rolle (owner/admin/manager).
 * Uten Supabase (demo/lokalt) brukes den faste demo-organisasjonen.
 */
import { DEMO_ORG_ID } from "./store";
import { demoAuthAllowed } from "@/lib/demo-mode";
import { can, type Permission, type Role } from "@/lib/permissions";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export class UnauthorizedError extends Error {
  status = 401;
}
export class ForbiddenError extends UnauthorizedError {
  status = 403;
}

export interface OrgContext {
  organizationId: string;
  /** Organisasjonens navn og innlogget brukers e-post (til Stripe-kunde o.l.). Tomt i demo. */
  orgName: string | null;
  email: string | null;
  canManage: boolean;
  demo: boolean;
}

export interface OrgAccessOptions {
  /** Krever at brukeren kan administrere organisasjonen (eier, admin, leder). */
  write?: boolean;
  /** Tillatelse fra src/lib/permissions.ts, f.eks. "payments.view". */
  permission?: Permission;
  /** Bare disse rollene slipper inn, f.eks. ["owner", "admin"]. */
  roles?: readonly Role[];
}

/** Eier og admin: abonnement, utbetalingskonto og fakturaopplysninger. */
export const ORG_ADMIN_ROLES = ["owner", "admin"] as const;

/** `write: true` krever at brukeren kan administrere organisasjonen. */
export async function requireOrgContext(opts: OrgAccessOptions = {}): Promise<OrgContext> {
  if (isSupabaseConfigured) {
    const { getCurrentOrg, canManage } = await import("@/lib/auth");
    const current = await getCurrentOrg();
    if (!current) throw new UnauthorizedError("Ikke innlogget");
    const manage = canManage(current.role);
    if (opts.write && !manage) throw new ForbiddenError("Du har ikke tilgang til å endre dette");
    if (opts.permission && !can(current.role, opts.permission)) throw new ForbiddenError("Du har ikke tilgang til dette");
    if (opts.roles && !opts.roles.includes(current.role)) throw new ForbiddenError("Du har ikke tilgang til dette");
    return {
      organizationId: current.organization.id,
      orgName: current.organization.name,
      email: current.user.email ?? current.organization.email ?? null,
      canManage: manage,
      demo: false,
    };
  }
  if (demoAuthAllowed()) return { organizationId: DEMO_ORG_ID, orgName: null, email: null, canManage: true, demo: true };
  throw new UnauthorizedError("Ikke innlogget");
}

export async function requireOrganizationId(opts: OrgAccessOptions = {}): Promise<string> {
  return (await requireOrgContext(opts)).organizationId;
}

/** For sider: sender til innlogging i stedet for å kaste. */
export async function requireOrganizationIdForPage(): Promise<string> {
  try {
    return await requireOrganizationId();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      const { redirect } = await import("next/navigation");
      redirect("/logg-inn");
    }
    throw err;
  }
}
