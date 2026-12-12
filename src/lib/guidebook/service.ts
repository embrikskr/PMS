import "server-only";
import { cache } from "react";
import { getCurrentOrg, canManage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, siteUrl } from "@/lib/supabase/env";
import { getDemoState } from "@/lib/automations/demo";
import { fetchPublicGuidebook, SupabaseGuidebookStore } from "./supabase-store";
import type { GuidebookStore, PublicGuidebook } from "./types";
import { DEMO_ORG } from "@/lib/automations/demo";
import { img } from "@/lib/app/data";
import { DemoRepo } from "@/lib/data/demo";
import type { PropertyLike } from "./defaults";

export interface GuidebookService {
  mode: "demo" | "live";
  canEdit: boolean;
  store: GuidebookStore;
  host: { name: string; phone?: string };
  shareUrl(token: string): string;
  /** Eiendommene, med det som trengs for å lage en standardguide. */
  properties(): Promise<PropertyLike[]>;
}

export async function getGuidebookService(): Promise<GuidebookService | null> {
  const base = siteUrl();
  if (!isSupabaseConfigured) {
    const state = await getDemoState();
    return {
      mode: "demo",
      canEdit: true,
      store: state.guides,
      host: { name: DEMO_ORG.host, phone: DEMO_ORG.hostPhone },
      shareUrl: (t) => `${base}/guide/${t}`,
      // Felles datalag: eiendommer lagt til i demoen får også guide.
      properties: async () =>
        (await new DemoRepo().listProperties()).map((p) => ({
          id: p.id,
          name: p.name,
          city: p.city,
          region: p.region,
          checkInTime: p.checkInTime,
          checkOutTime: p.checkOutTime,
          lockType: p.lockType,
          amenities: p.amenities,
          image: p.images[0] ? (p.images[0].startsWith("http") ? p.images[0] : img(p.images[0], 1600)) : null,
          wifiName: p.wifiName ?? p.nickname,
          wifiPassword: p.wifiPassword,
          accessInstructions: p.accessInstructions,
          houseRules: p.houseRules,
        })),
    };
  }
  const current = await getCurrentOrg();
  if (!current) return null;
  const db = await createClient();
  return {
    mode: "live",
    canEdit: canManage(current.role),
    store: new SupabaseGuidebookStore(db, current.organization.id),
    host: { name: current.profile?.full_name?.split(" ")[0] ?? current.organization.name, phone: current.profile?.phone ?? undefined },
    shareUrl: (t) => `${base}/guide/${t}`,
    properties: async () => {
      const { data, error } = await db
        .from("properties")
        .select("id, name, city, region, check_in_time, check_out_time, amenities, cover_image_url, wifi_name, wifi_password, house_rules, parking_info, access_instructions")
        .eq("organization_id", current.organization.id)
        .neq("status", "archived")
        .order("name");
      if (error) throw new Error(error.message);
      return (data ?? []).map((p) => ({
        id: p.id,
        name: p.name,
        city: p.city,
        region: p.region,
        checkInTime: p.check_in_time?.slice(0, 5),
        checkOutTime: p.check_out_time?.slice(0, 5),
        amenities: p.amenities,
        image: p.cover_image_url,
        wifiName: p.wifi_name,
        wifiPassword: p.wifi_password,
        houseRules: p.house_rules,
        parkingInfo: p.parking_info,
        accessInstructions: p.access_instructions,
      }));
    },
  };
}

/** Cachet per forespørsel, så metadata og side teller ett besøk. */
export const getPublicGuidebook = cache(async function getPublicGuidebook(token: string): Promise<PublicGuidebook | null> {
  if (!/^[a-z0-9-]{6,64}$/i.test(token)) return null;
  if (!isSupabaseConfigured) {
    const state = await getDemoState();
    const g = state.guides.getByToken(token);
    if (!g || !g.published) return null;
    g.viewCount += 1;
    const p = await new DemoRepo().getProperty(g.propertyId);
    return {
      title: g.title,
      intro: g.intro,
      coverImageUrl: g.coverImageUrl,
      language: g.language,
      facts: g.facts,
      sections: g.sections.filter((s) => !s.hidden),
      propertyName: p?.name ?? g.title,
      city: p?.city,
      orgName: DEMO_ORG.name,
      updatedAt: g.updatedAt,
    };
  }
  const db = await createClient();
  return fetchPublicGuidebook(db, token);
});
