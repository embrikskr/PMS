"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getGuidebookService } from "@/lib/guidebook/service";
import type { GuidebookInput } from "@/lib/guidebook/types";

const Item = z.object({ name: z.string().max(120), description: z.string().max(1000).optional(), url: z.string().max(500).optional(), category: z.string().max(40).optional() });
const Section = z.object({
  id: z.string().max(40),
  kind: z.enum(["welcome", "arrival", "wifi", "rules", "parking", "checkout", "tips", "emergency", "custom"]),
  title: z.string().trim().min(1, "Alle seksjoner trenger en tittel").max(120),
  body: z.string().max(10_000),
  items: z.array(Item).max(50).optional(),
  hidden: z.boolean().optional(),
});
const Schema = z.object({
  id: z.string().optional(),
  propertyId: z.string().min(1),
  title: z.string().trim().min(1, "Guiden trenger en tittel").max(160),
  intro: z.string().max(2000),
  coverImageUrl: z.string().url().or(z.literal("")).nullable().optional(),
  language: z.string().min(2).max(5),
  facts: z.object({
    address: z.string().max(300).optional(),
    wifiName: z.string().max(120).optional(),
    wifiPassword: z.string().max(120).optional(),
    checkInTime: z.string().max(10).optional(),
    checkOutTime: z.string().max(10).optional(),
    hostName: z.string().max(120).optional(),
    hostPhone: z.string().max(40).optional(),
    mapUrl: z.string().max(500).optional(),
  }),
  sections: z.array(Section).max(30),
  published: z.boolean(),
});

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

async function svc() {
  const s = await getGuidebookService();
  if (!s) throw new Error("Du må være logget inn.");
  if (!s.canEdit) throw new Error("Bare eier, admin og leder kan endre gjesteguiden.");
  return s;
}

export async function saveGuidebookAction(input: GuidebookInput): Promise<Result<{ shareToken: string; updatedAt: string }>> {
  try {
    const parsed = Schema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Ugyldig guide" };
    const s = await svc();
    const g = await s.store.save({ ...parsed.data, coverImageUrl: parsed.data.coverImageUrl || null } as GuidebookInput);
    revalidatePath("/app/guidebok");
    return { ok: true, data: { shareToken: g.shareToken, updatedAt: g.updatedAt } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function regenerateLinkAction(id: string): Promise<Result<{ shareToken: string }>> {
  try {
    const s = await svc();
    const g = await s.store.regenerateToken(id);
    revalidatePath("/app/guidebok");
    return { ok: true, data: { shareToken: g.shareToken } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
