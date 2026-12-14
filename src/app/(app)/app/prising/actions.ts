"use server";
/**
 * Server actions for prissiden: bruk prisforslag (lagres i kalenderen via datalaget)
 * og vertens egne arrangementer.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentOrg, canManage } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import type { CalendarBulkChange } from "@/lib/data";
import { reportError } from "@/lib/observability";
import { PricingEventInput, memoryEventStore, supabaseEventStore, type PricingEvent, type PricingEventStore } from "@/lib/pricing/events";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { memoryChangeStore, supabaseChangeStore, type PriceChange, type PriceChangeStore } from "@/lib/pricing/changelog";
import { createClient } from "@/lib/supabase/server";
import { getLocale } from "@/i18n/server";
import { pricingText } from "@/i18n/messages/app/pricing";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const isRedirect = (err: unknown) => !!err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_");

/** Feilmeldingene vises på prissiden: bruk dashbordspråket. */
const errorText = async () => pricingText[await getLocale()].errors;

/** Feil med en melding som er laget for brukeren (allerede på riktig språk). */
class UserError extends Error {}

async function run<T>(what: string, fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    if (isRedirect(err)) throw err;
    if (err instanceof UserError) return { ok: false, error: err.message };
    void reportError(err, { area: "other", action: what });
    return { ok: false, error: err instanceof Error ? err.message : (await errorText()).generic };
  }
}

/** Demo: i minnet. Ellers Supabase med brukerens sesjon (RLS). write krever leder-rolle. */
async function eventStore(write: boolean): Promise<PricingEventStore> {
  if (!isSupabaseConfigured) return memoryEventStore("demo");
  const org = await getCurrentOrg();
  if (!org) throw new UserError((await errorText()).signedOut);
  if (write && !canManage(org.role)) throw new UserError((await errorText()).noAccess);
  // Tabellen er ikke i de genererte typene ennå.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return supabaseEventStore((await createClient()) as any, org.organization.id, org.user.id);
}

/** Prisloggen. Lesing for alle ansatte, skriving krever leder-rolle (samme som å endre priser). */
async function changeStore(write: boolean): Promise<PriceChangeStore> {
  if (!isSupabaseConfigured) return memoryChangeStore("demo");
  const org = await getCurrentOrg();
  if (!org) throw new UserError((await errorText()).signedOut);
  if (write && !canManage(org.role)) throw new UserError((await errorText()).noAccess);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return supabaseChangeStore((await createClient()) as any, org.organization.id, org.user.id);
}

export async function listPriceChangesAction(propertyId?: string | null): Promise<Result<PriceChange[]>> {
  if (propertyId != null && (typeof propertyId !== "string" || propertyId.length > 100)) return { ok: false, error: (await errorText()).invalidPrices };
  return run("listPriceChanges", async () => (await changeStore(false)).list({ propertyId: propertyId || null, limit: 300 }));
}

export async function listPricingEventsAction(): Promise<Result<PricingEvent[]>> {
  return run("listPricingEvents", async () => (await eventStore(false)).list());
}

export async function addPricingEventAction(input: unknown): Promise<Result<PricingEvent>> {
  const parsed = PricingEventInput.safeParse(input);
  if (!parsed.success) {
    // Skjemaet (src/lib/pricing/events.ts) har norske meldinger: finn riktig tekst ut fra feltet som feilet.
    const t = await errorText();
    const field = parsed.error.issues[0]?.path[0];
    const refine = parsed.error.issues[0]?.code === "custom";
    return { ok: false, error: field === "name" ? t.nameRequired : field === "adjustPct" ? t.adjustRange : refine ? t.endAfterStart : t.invalidEvent };
  }
  return run("addPricingEvent", async () => (await eventStore(true)).add(parsed.data));
}

export async function removePricingEventAction(id: string): Promise<Result<undefined>> {
  if (typeof id !== "string" || !id || id.length > 100) return { ok: false, error: (await errorText()).invalidEvent };
  return run("removePricingEvent", async () => {
    await (await eventStore(true)).remove(id);
    return undefined;
  });
}

const PriceItems = z
  .array(
    z.object({
      propertyId: z.string().min(1).max(100),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      price: z.number().positive().max(1_000_000),
      minStay: z.number().int().min(1).max(60).optional(),
      /** For prisloggen: pris og minimum netter før endringen, og begrunnelsene fra prismotoren. */
      oldPrice: z.number().min(0).max(1_000_000).nullable().optional(),
      oldMinStay: z.number().int().min(1).max(60).nullable().optional(),
      reasons: z.array(z.string().max(200)).max(20).optional(),
    }),
  )
  .min(1)
  .max(5000);

const Source = z.enum(["manual", "semi"]).default("manual");

/** «Bruk forslag»: skriver prisene til kalenderen i ett kall. Kalenderen og bookingsiden leser samme felt. */
export async function applyPricesAction(items: unknown, source?: unknown): Promise<Result<{ nights: number }>> {
  const parsed = PriceItems.safeParse(items);
  const src = Source.safeParse(source ?? undefined);
  if (!parsed.success || !src.success) return { ok: false, error: (await errorText()).invalidPrices };
  return run("applyPrices", async () => {
    const groups = new Map<string, CalendarBulkChange>();
    for (const it of parsed.data) {
      const price = Math.round(it.price);
      const k = `${it.propertyId}|${price}|${it.minStay ?? ""}`;
      const g = groups.get(k);
      if (g) g.dates.push(it.date);
      else groups.set(k, { propertyId: it.propertyId, dates: [it.date], patch: it.minStay ? { price, minStay: it.minStay } : { price } });
    }
    await (await getRepo()).setCalendarBulk([...groups.values()]);
    // Prisloggen: en feil her skal ikke stoppe prisendringen, men meldes.
    try {
      await (await changeStore(true)).add(
        parsed.data.map((it) => ({
          propertyId: it.propertyId,
          night: it.date,
          oldPrice: it.oldPrice ?? null,
          newPrice: Math.round(it.price),
          oldMinStay: it.oldMinStay ?? null,
          newMinStay: it.minStay ?? null,
          reasons: it.reasons ?? [],
          source: src.data,
        })),
      );
    } catch (err) {
      void reportError(err, { area: "other", action: "logPriceChanges" });
    }
    revalidatePath("/app", "layout");
    return { nights: parsed.data.length };
  });
}
