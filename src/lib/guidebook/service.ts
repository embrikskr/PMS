import "server-only";
import { getCurrentOrg, canManage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, siteUrl } from "@/lib/supabase/env";
import { getDemoState } from "@/lib/automations/demo";
import { fetchPublicGuidebook, SupabaseGuidebookStore } from "./supabase-store";
import type { GuidebookStore, PublicGuidebook } from "./types";
import { DEMO_ORG } from "@/lib/automations/demo";
import * as demo from "@/lib/app/data";

export interface GuidebookService {
  mode: "demo" | "live";
  canEdit: boolean;
  store: GuidebookStore;
  host: { name: string; phone?: string };
  shareUrl(token: string): string;
}

export async function getGuidebookService(): Promise<GuidebookService | null> {
  const base = siteUrl();
  if (!isSupabaseConfigured) {
    const state = await getDemoState();
    return { mode: "demo", canEdit: true, store: state.guides, host: { name: DEMO_ORG.host, phone: DEMO_ORG.hostPhone }, shareUrl: (t) => `${base}/guide/${t}` };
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
  };
}

export async function getPublicGuidebook(token: string): Promise<PublicGuidebook | null> {
  if (!/^[a-z0-9-]{6,64}$/i.test(token)) return null;
  if (!isSupabaseConfigured) {
    const state = await getDemoState();
    const g = state.guides.getByToken(token);
    if (!g || !g.published) return null;
    g.viewCount += 1;
    const p = demo.properties.find((x) => x.id === g.propertyId);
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
}
