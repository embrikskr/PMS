/**
 * Felt vaskeappen trenger som datalaget ikke gir videre (adresse, koordinater, oppgavens notat).
 * Leses rett fra databasen med service-rollen, alltid filtrert på organisasjon. Demo: tomt.
 */
import { isSupabaseConfigured } from "@/lib/supabase/env";

export interface PropertyPlace {
  address: string | null;
  latitude: number | null;
  longitude: number | null;
}

export async function propertyPlace(orgId: string, propertyId: string): Promise<PropertyPlace> {
  if (!isSupabaseConfigured) return { address: null, latitude: null, longitude: null };
  const { createAdminClient } = await import("@/lib/supabase/server");
  const { data } = await createAdminClient()
    .from("properties")
    .select("address_line1, postal_code, city, latitude, longitude")
    .eq("organization_id", orgId)
    .eq("id", propertyId)
    .maybeSingle();
  if (!data) return { address: null, latitude: null, longitude: null };
  const address = [data.address_line1, [data.postal_code, data.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return {
    address: data.address_line1 ? address : null,
    latitude: data.latitude === null ? null : Number(data.latitude),
    longitude: data.longitude === null ? null : Number(data.longitude),
  };
}

/** Vertens notat på selve oppgaven (tasks.description). */
export async function taskNote(orgId: string, taskId: string): Promise<string | null> {
  if (!isSupabaseConfigured) return null;
  const { createAdminClient } = await import("@/lib/supabase/server");
  const { data } = await createAdminClient().from("tasks").select("description").eq("organization_id", orgId).eq("id", taskId).maybeSingle();
  return data?.description?.trim() || null;
}

/** E-post til lederne i organisasjonen (for varsel om avvik som haster). Demo: ingen. */
export async function managerEmails(orgId: string): Promise<string[]> {
  if (!isSupabaseConfigured) return [];
  const { createAdminClient } = await import("@/lib/supabase/server");
  const db = createAdminClient();
  const { data: members } = await db.from("organization_members").select("user_id, role").eq("organization_id", orgId).in("role", ["owner", "admin", "manager"]);
  const ids = (members ?? []).map((m) => m.user_id);
  if (ids.length === 0) return [];
  const { data: profiles } = await db.from("profiles").select("email").in("id", ids);
  return [...new Set((profiles ?? []).map((p) => p.email).filter((e): e is string => Boolean(e)))];
}

/** Organisasjonens navn (til bunnteksten i e-post til vaskere). */
export async function orgName(orgId: string): Promise<string> {
  if (!isSupabaseConfigured) return "Demo-utleieren";
  const { createAdminClient } = await import("@/lib/supabase/server");
  const { data } = await createAdminClient().from("organizations").select("name").eq("id", orgId).maybeSingle();
  return data?.name ?? "";
}

/**
 * Organisasjonens språk (nb, sv, da, fi, en) til e-post til lederne. Uten eget valg: landets språk.
 * Demo og feil: norsk.
 */
export async function orgLocale(orgId: string): Promise<"nb" | "sv" | "da" | "fi" | "en"> {
  if (!isSupabaseConfigured) return "nb";
  try {
    const { createAdminClient } = await import("@/lib/supabase/server");
    const { data } = await createAdminClient().from("organizations").select("*").eq("id", orgId).maybeSingle();
    const row = (data ?? {}) as { locale?: string | null; country?: string | null };
    if (row.locale === "nb" || row.locale === "sv" || row.locale === "da" || row.locale === "fi" || row.locale === "en") return row.locale;
    return ({ NO: "nb", SE: "sv", DK: "da", FI: "fi" } as const)[String(row.country ?? "").toUpperCase() as "NO" | "SE" | "DK" | "FI"] ?? "nb";
  } catch {
    return "nb";
  }
}
