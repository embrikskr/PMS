import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, siteUrl } from "@/lib/supabase/env";

/** Delingsnøkkelen til den publiserte gjesteguiden for en eiendom, eller null. Brukes i bekreftelser. */
export async function publishedGuideToken(propertyId: string): Promise<string | null> {
  try {
    if (!isSupabaseConfigured) {
      const { getDemoState } = await import("@/lib/automations/demo");
      const g = await (await getDemoState()).guides.getByProperty(propertyId);
      return g?.published ? g.shareToken : null;
    }
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
    const { createAdminClient } = await import("@/lib/supabase/server");
    const db = createAdminClient() as unknown as SupabaseClient;
    const { data } = await db.from("guidebooks").select("share_token, published").eq("property_id", propertyId).maybeSingle();
    return data?.published ? (data.share_token as string) : null;
  } catch {
    return null;
  }
}

/** Lenke til gjesteguiden. Med portalToken vises også gjestens eget opphold. */
export function guideUrl(shareToken: string, portalToken?: string | null) {
  return `${siteUrl()}/guide/${shareToken}${portalToken ? `?b=${portalToken}` : ""}`;
}
