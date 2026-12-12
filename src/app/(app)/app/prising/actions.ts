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
import { createClient } from "@/lib/supabase/server";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const isRedirect = (err: unknown) => !!err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_");

async function run<T>(what: string, fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    if (isRedirect(err)) throw err;
    void reportError(err, { area: "other", action: what });
    return { ok: false, error: err instanceof Error ? err.message : "Noe gikk galt" };
  }
}

/** Demo: i minnet. Ellers Supabase med brukerens sesjon (RLS). write krever leder-rolle. */
async function eventStore(write: boolean): Promise<PricingEventStore> {
  if (!isSupabaseConfigured) return memoryEventStore("demo");
  const org = await getCurrentOrg();
  if (!org) throw new Error("Du må være innlogget.");
  if (write && !canManage(org.role)) throw new Error("Du har ikke tilgang til å endre dette.");
  // Tabellen er ikke i de genererte typene ennå.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return supabaseEventStore((await createClient()) as any, org.organization.id, org.user.id);
}

export async function listPricingEventsAction(): Promise<Result<PricingEvent[]>> {
  return run("listPricingEvents", async () => (await eventStore(false)).list());
}

export async function addPricingEventAction(input: unknown): Promise<Result<PricingEvent>> {
  const parsed = PricingEventInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Ugyldig arrangement." };
  return run("addPricingEvent", async () => (await eventStore(true)).add(parsed.data));
}

export async function removePricingEventAction(id: string): Promise<Result<undefined>> {
  if (typeof id !== "string" || !id || id.length > 100) return { ok: false, error: "Ugyldig arrangement." };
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
    }),
  )
  .min(1)
  .max(5000);

/** «Bruk forslag»: skriver prisene til kalenderen i ett kall. Kalenderen og bookingsiden leser samme felt. */
export async function applyPricesAction(items: unknown): Promise<Result<{ nights: number }>> {
  const parsed = PriceItems.safeParse(items);
  if (!parsed.success) return { ok: false, error: "Ugyldige priser." };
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
    revalidatePath("/app", "layout");
    return { nights: parsed.data.length };
  });
}
