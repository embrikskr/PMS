/**
 * Inngang til datalaget. Bruk bare på serveren (serverkomponenter, server actions, route handlers).
 *
 *   const repo = await getRepo();          // innlogget, RLS
 *   const pub = getPublicRepo();           // offentlige sider (direktebooking, guidebok)
 *   const svc = getServiceRepo(orgId);     // webhooks/cron, omgår RLS
 */
import "server-only";

import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { requireOrg } from "@/lib/auth";
import { reportError } from "@/lib/observability";
import { storeModeFor } from "@/lib/payments/persistence";
import { DemoPublicRepo, DemoRepo } from "./demo";
import { SupabasePublicRepo, SupabaseRepo } from "./supabase";
import type { PublicRepo, Repo } from "./types";

export * from "./types";
export { buildQuote } from "./pricing";

export const isDemoMode = !isSupabaseConfigured;

/** Repo for innlogget bruker i aktiv organisasjon. Demo når Supabase ikke er satt opp. */
export const getRepo = cache(async (): Promise<Repo> => {
  if (!isSupabaseConfigured) return new DemoRepo();
  const current = await requireOrg();
  const supabase = await createClient();
  return new SupabaseRepo(
    supabase,
    current.organization.id,
    {
      id: current.user.id,
      name: current.profile?.full_name || current.user.email?.split("@")[0] || "",
      email: current.user.email,
      role: current.role,
    },
    current.organization,
  );
});

/** Kastes når offentlige sider ikke kan lese ekte data fordi serveren mangler service role-nøkkelen. */
export class PublicRepoConfigError extends Error {
  status = 503;
  constructor() {
    super("Offentlige sider kan ikke vises: SUPABASE_SERVICE_ROLE_KEY mangler på serveren. Legg inn nøkkelen og start på nytt.");
    this.name = "PublicRepoConfigError";
  }
}

let publicRepoReported = false;

/**
 * Uinnlogget tilgang for offentlige sider (bookingside, gjesteguide). Krever SUPABASE_SERVICE_ROLE_KEY
 * når Supabase er satt opp. Mangler nøkkelen i produksjon, kaster vi en tydelig feil (og varsler én gang)
 * i stedet for å vise demoeiendommer til ekte gjester. Samme regel som storeModeFor i payments/persistence.
 */
export function getPublicRepo(): PublicRepo {
  const mode = storeModeFor(isSupabaseConfigured);
  if (mode === "live") return new SupabasePublicRepo(createAdminClient());
  if (mode === "memory") return new DemoPublicRepo();
  const err = new PublicRepoConfigError();
  if (!publicRepoReported) {
    publicRepoReported = true;
    void reportError(err, { area: "site", step: "service-role-missing" });
  }
  throw err;
}

/** For betrodd serverkode (webhooks, cron, automasjoner) uten innlogget bruker. */
export function getServiceRepo(organizationId: string): Repo {
  if (!isSupabaseConfigured) return new DemoRepo();
  return new SupabaseRepo(createAdminClient(), organizationId);
}
