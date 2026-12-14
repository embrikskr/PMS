"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getGuidebookService } from "@/lib/guidebook/service";
import type { GuidebookInput, GuideTranslation } from "@/lib/guidebook/types";
import { GUEST_LANGS, isGuestLang } from "@/lib/guest-lang";
import { getLocale } from "@/i18n/server";
import { guidebookText } from "@/i18n/messages/app/guidebook";

const Item = z.object({ name: z.string().max(120), description: z.string().max(1000).optional(), url: z.string().max(500).optional(), category: z.string().max(40).optional() });
const Section = z.object({
  id: z.string().max(40),
  kind: z.enum(["welcome", "arrival", "wifi", "rules", "parking", "checkout", "tips", "emergency", "custom"]),
  title: z.string().trim().min(1).max(120),
  body: z.string().max(10_000),
  items: z.array(Item).max(50).optional(),
  hidden: z.boolean().optional(),
  images: z.array(z.string().max(2_000_000).refine((u) => /^https:\/\//.test(u) || u.startsWith("data:image/"), "bilde")).max(8).optional(),
});
const Schema = z.object({
  id: z.string().optional(),
  propertyId: z.string().min(1),
  title: z.string().trim().min(1).max(160),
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
    doorCode: z.string().max(40).optional(),
    wifiVisibility: z.enum(["checkin_day", "always"]).optional(),
  }),
  sections: z.array(Section).max(30),
  published: z.boolean(),
});

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

/** Feilmeldinger på dashbordets språk (informasjonskapselen følger med server actions). */
async function errorText() {
  return guidebookText[await getLocale()].errors;
}

async function svc() {
  const s = await getGuidebookService();
  const t = await errorText();
  if (!s) throw new Error(t.login);
  if (!s.canEdit) throw new Error(t.noEdit);
  return s;
}

export async function saveGuidebookAction(input: GuidebookInput): Promise<Result<{ shareToken: string; updatedAt: string }>> {
  try {
    const parsed = Schema.safeParse(input);
    if (!parsed.success) {
      const t = await errorText();
      const path = parsed.error.issues[0]?.path ?? [];
      // Tom tittel på guiden eller en seksjon har egne meldinger. Resten er «ugyldig».
      const error = path[0] === "title" ? t.guideTitle : path[0] === "sections" && path[2] === "title" ? t.sectionTitle : t.invalid;
      return { ok: false, error };
    }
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

/**
 * Oversetter den lagrede guiden til språkene med AI og lagrer oversettelsene.
 * Guiden må være lagret først (vi oversetter det gjestene ser). Feil per språk rapporteres samlet.
 */
export async function translateGuideAction(propertyId: string, langs: string[]): Promise<Result<{ done: string[]; translations: Record<string, GuideTranslation> }>> {
  try {
    const s = await svc();
    const t = await errorText();
    const g = await s.store.getByProperty(propertyId);
    if (!g) return { ok: false, error: t.saveFirst };
    const targets = [...new Set(langs)].filter((l) => isGuestLang(l) && l !== g.language).slice(0, GUEST_LANGS.length);
    if (!targets.length) return { ok: false, error: t.invalid };
    const { isAiConfigured, AiQuotaError } = await import("@/lib/ai/client");
    if (!isAiConfigured()) return { ok: false, error: t.aiOff };
    const caller = await actionCaller();
    const { translateGuide } = await import("@/lib/guidebook/ai");
    const translations = { ...(g.translations ?? {}) } as Record<string, GuideTranslation>;
    const done: string[] = [];
    let quota = false;
    for (const lang of targets) {
      try {
        translations[lang] = await translateGuide(g, lang, caller);
        done.push(lang);
      } catch (e) {
        if (e instanceof AiQuotaError) {
          quota = true;
          break;
        }
        const { reportError } = await import("@/lib/observability");
        await reportError(e, { area: "guide", step: "translate", lang });
      }
    }
    if (done.length) {
      const { id: _id, shareToken: _s, viewCount: _v, updatedAt: _u, ...rest } = g;
      void _s;
      void _v;
      void _u;
      await s.store.save({ ...rest, id: _id, translations });
      revalidatePath(`/app/guidebok/${propertyId}`);
    }
    if (!done.length) return { ok: false, error: quota ? t.aiQuota : t.translateFailed };
    return { ok: true, data: { done, translations } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Fjerner én oversettelse (gjestene ser da originalen eller engelsk). */
export async function removeTranslationAction(propertyId: string, lang: string): Promise<Result> {
  try {
    const s = await svc();
    const g = await s.store.getByProperty(propertyId);
    if (!g) return { ok: true, data: undefined };
    const translations = { ...(g.translations ?? {}) };
    delete translations[lang];
    const { shareToken: _s, viewCount: _v, updatedAt: _u, ...rest } = g;
    void _s;
    void _v;
    void _u;
    await s.store.save({ ...rest, translations });
    revalidatePath(`/app/guidebok/${propertyId}`);
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** AI-kaller for verten: demo per «IP», ellers organisasjonen (telles mot månedskvoten). */
async function actionCaller() {
  const { isSupabaseConfigured } = await import("@/lib/supabase/env");
  const { demoCaller, withMetering } = await import("@/lib/ai/auth");
  if (!isSupabaseConfigured) return demoCaller("dashboard");
  const { getCurrentOrg } = await import("@/lib/auth");
  const me = await getCurrentOrg();
  if (!me) return null;
  return withMetering({ userId: me.user.id, orgId: me.organization.id, plan: me.organization.plan, timezone: me.organization.timezone });
}
