import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json, Tables } from "@/types/database";
import { newToken } from "./defaults";
import type { GuideFacts, Guidebook, GuidebookInput, GuidebookStore, GuideSection, GuideTranslations } from "./types";
import type { GuideSource } from "./service";

type Db = SupabaseClient<Database>;

function fromRow(r: Tables<"guidebooks">): Guidebook {
  return {
    id: r.id,
    propertyId: r.property_id,
    title: r.title,
    intro: r.intro ?? "",
    coverImageUrl: r.cover_image_url,
    language: r.language,
    facts: (r.facts as unknown as GuideFacts) ?? {},
    sections: (r.sections as unknown as GuideSection[]) ?? [],
    translations: ((r as { translations?: unknown }).translations as GuideTranslations | undefined) ?? {},
    published: r.published,
    shareToken: r.share_token,
    viewCount: r.view_count,
    updatedAt: r.updated_at,
  };
}

export class SupabaseGuidebookStore implements GuidebookStore {
  constructor(private db: Db, private orgId: string) {}

  async list() {
    const { data, error } = await this.db.from("guidebooks").select("*").eq("organization_id", this.orgId);
    if (error) throw new Error(error.message);
    return (data ?? []).map(fromRow);
  }
  async getByProperty(propertyId: string) {
    const { data, error } = await this.db.from("guidebooks").select("*").eq("organization_id", this.orgId).eq("property_id", propertyId).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? fromRow(data) : null;
  }
  async save(input: GuidebookInput) {
    const row = {
      organization_id: this.orgId,
      property_id: input.propertyId,
      title: input.title,
      intro: input.intro,
      cover_image_url: input.coverImageUrl ?? null,
      language: input.language,
      facts: input.facts as unknown as Json,
      sections: input.sections as unknown as Json,
      ...(input.translations ? { translations: input.translations as unknown as Json } : {}),
      published: input.published,
    };
    const { data, error } = await this.db.from("guidebooks").upsert(row, { onConflict: "property_id" }).select("*").single();
    if (error) throw new Error(error.message);
    return fromRow(data);
  }
  async regenerateToken(id: string) {
    const { data, error } = await this.db.from("guidebooks").update({ share_token: newToken() }).eq("id", id).eq("organization_id", this.orgId).select("*").single();
    if (error) throw new Error(error.message);
    return fromRow(data);
  }
}

type PublicRow = {
  title: string;
  intro: string | null;
  cover_image_url: string | null;
  language: string;
  facts: GuideFacts;
  sections: GuideSection[];
  translations?: GuideTranslations | null;
  organization_id?: string | null;
  property_id?: string | null;
  updated_at: string;
  property: { name: string; city: string | null; cover_image_url?: string | null };
  organization: { name: string };
};

function toSource(g: PublicRow): GuideSource {
  return {
    guide: {
      title: g.title,
      intro: g.intro ?? "",
      coverImageUrl: g.cover_image_url ?? g.property.cover_image_url ?? null,
      language: g.language,
      facts: g.facts ?? {},
      sections: (g.sections ?? []).filter((s) => !s.hidden),
      propertyName: g.property.name,
      city: g.property.city,
      orgName: g.organization.name,
      updatedAt: g.updated_at,
    },
    orgId: g.organization_id ?? null,
    propertyId: g.property_id ?? null,
    translations: g.translations ?? {},
  };
}

/**
 * Offentlig oppslag via security definer-funksjonen (fungerer med anon-nøkkel).
 * Funksjonen tar aldri med fast dørkode, og Wi-Fi-passordet bare når verten har valgt «alltid».
 */
export async function fetchPublicGuidebook(db: Db, token: string): Promise<GuideSource | null> {
  const { data, error } = await db.rpc("get_published_guidebook", { token });
  if (error || !data) return null;
  return toSource(data as unknown as PublicRow);
}

/** Samme oppslag med admin-klient, uten å telle et besøk. Fjerner hemmelighetene selv. */
export async function fetchGuideSourceAdmin(db: Db, token: string): Promise<GuideSource | null> {
  const { data, error } = await db
    .from("guidebooks")
    .select("*, property:properties(name, city, cover_image_url), organization:organizations(name)")
    .eq("share_token", token)
    .eq("published", true)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as unknown as PublicRow;
  const { doorCode: _d, wifiPassword, ...facts } = (row.facts ?? {}) as GuideFacts;
  void _d;
  return toSource({ ...row, facts: row.facts?.wifiVisibility === "always" ? { ...facts, wifiPassword } : facts });
}
