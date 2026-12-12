import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json, Tables } from "@/types/database";
import { newToken } from "./defaults";
import type { GuideFacts, Guidebook, GuidebookInput, GuidebookStore, GuideSection, PublicGuidebook } from "./types";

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

/** Offentlig oppslag via security definer-funksjonen (fungerer med anon-nøkkel). */
export async function fetchPublicGuidebook(db: Db, token: string): Promise<PublicGuidebook | null> {
  const { data, error } = await db.rpc("get_published_guidebook", { token });
  if (error || !data) return null;
  const g = data as unknown as {
    title: string;
    intro: string | null;
    cover_image_url: string | null;
    language: string;
    facts: GuideFacts;
    sections: GuideSection[];
    updated_at: string;
    property: { name: string; city: string | null };
    organization: { name: string };
  };
  return {
    title: g.title,
    intro: g.intro ?? "",
    coverImageUrl: g.cover_image_url,
    language: g.language,
    facts: g.facts ?? {},
    sections: (g.sections ?? []).filter((s) => !s.hidden),
    propertyName: g.property.name,
    city: g.property.city,
    orgName: g.organization.name,
    updatedAt: g.updated_at,
  };
}
