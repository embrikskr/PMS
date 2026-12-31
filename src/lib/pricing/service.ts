import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { systemCaller, type AiCaller } from "@/lib/ai/auth";
import { AiQuotaError, isAiConfigured } from "@/lib/ai/client";
import { aiAdjustPrices } from "./ai";
import { addDaysISO, toISO, type ISODate } from "./dates";
import { occupancy, priceNights, type PricedNight } from "./engine";
import { eventsFor, supabaseEventStore } from "./events";
import { supabaseChangeStore, type PriceChangeSource } from "./changelog";
import { aiArea, areaDemandFrom } from "./market/area";
import { getAreaData, type AreaData } from "./market";
import { getComps, purgeOldComps } from "./market/airroi";
import { aiComps, compGroupFor, type CompData } from "./market/comps";
import { aiWebPrices, eventsForAi, guestsFor, researchAreaFor } from "./market/research";
import { getResearch } from "./market/research-run";
import { skiDestinationFor, skiSeasonsBetween } from "./market/ski";
import { DEFAULT_SETTINGS, PricingSettingsInput, parseRules, type PricingSettings } from "./settings";

/** Supabase-klient uten tabelltyper: nye tabeller (pricing_settings m.fl.) er ikke i de genererte typene ennå. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = SupabaseClient<any, any, any>;

export class PricingError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const ACTIVE_BOOKING = ["pending", "confirmed", "checked_in", "checked_out"];

type UnitContext = {
  unit: { id: string; name: string; property_id: string };
  property: {
    id: string;
    name: string;
    type: string | null;
    city: string | null;
    region: string | null;
    country: string | null;
    currency: string;
    base_price: number | null;
    min_nights: number;
    max_guests: number | null;
    bedrooms: number | null;
    amenities: string[] | null;
    latitude: number | null;
    longitude: number | null;
  };
  ratePlan: { id: string; base_price: number | null; min_stay: number | null } | null;
};

function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): NonNullable<T> {
  if (res.error) throw new PricingError(`${what}: ${res.error.message}`, 500);
  if (res.data == null) throw new PricingError(`${what} finnes ikke`, 404);
  return res.data as NonNullable<T>;
}

/** Finn enheten (direkte, eller eiendommens første aktive enhet). */
export async function resolveUnitId(db: Db, orgId: string, ref: { unitId?: string | null; propertyId?: string | null }) {
  if (ref.unitId) return ref.unitId;
  if (!ref.propertyId) throw new PricingError("unitId eller propertyId mangler");
  const res = await db
    .from("units")
    .select("id")
    .eq("organization_id", orgId)
    .eq("property_id", ref.propertyId)
    .eq("is_active", true)
    .order("position")
    .limit(1)
    .maybeSingle();
  return must(res, "Enhet").id as string;
}

async function loadUnit(db: Db, orgId: string, unitId: string): Promise<UnitContext> {
  const unit = must(
    await db.from("units").select("id, name, property_id").eq("organization_id", orgId).eq("id", unitId).maybeSingle(),
    "Enhet",
  ) as UnitContext["unit"];
  const [property, ratePlan] = await Promise.all([
    db
      .from("properties")
      .select("id, name, type, city, region, country, currency, base_price, min_nights, max_guests, bedrooms, amenities, latitude, longitude")
      .eq("organization_id", orgId)
      .eq("id", unit.property_id)
      .maybeSingle(),
    db
      .from("rate_plans")
      .select("id, base_price, min_stay")
      .eq("organization_id", orgId)
      .eq("unit_id", unitId)
      .eq("is_default", true)
      .maybeSingle(),
  ]);
  return {
    unit,
    property: must(property, "Eiendom") as UnitContext["property"],
    ratePlan: (ratePlan.data ?? null) as UnitContext["ratePlan"],
  };
}

export async function getPricingSettings(db: Db, orgId: string, unitId: string): Promise<PricingSettings & { lastRunAt: string | null }> {
  const { data, error } = await db
    .from("pricing_settings")
    .select("mode, use_ai, min_price, max_price, rules, last_run_at")
    .eq("organization_id", orgId)
    .eq("unit_id", unitId)
    .maybeSingle();
  if (error) throw new PricingError(error.message, 500);
  if (!data) return { ...DEFAULT_SETTINGS, lastRunAt: null };
  return {
    mode: data.mode,
    useAi: data.use_ai,
    minPrice: data.min_price == null ? null : Number(data.min_price),
    maxPrice: data.max_price == null ? null : Number(data.max_price),
    rules: parseRules(data.rules),
    lastRunAt: data.last_run_at,
  };
}

export async function savePricingSettings(db: Db, orgId: string, unitId: string, input: unknown, userId?: string | null) {
  const parsed = PricingSettingsInput.safeParse(input);
  if (!parsed.success) throw new PricingError("Ugyldige prisregler");
  const s = parsed.data;
  if (s.minPrice != null && s.maxPrice != null && s.minPrice > s.maxPrice) {
    throw new PricingError("Minstepris kan ikke være høyere enn makspris");
  }
  const { error } = await db.from("pricing_settings").upsert(
    {
      unit_id: unitId,
      organization_id: orgId,
      mode: s.mode,
      use_ai: s.useAi,
      min_price: s.minPrice ?? null,
      max_price: s.maxPrice ?? null,
      rules: s.rules,
      updated_by: userId && userId !== "demo" ? userId : null,
    },
    { onConflict: "unit_id" },
  );
  if (error) throw new PricingError(error.message, 500);
  return s;
}

export type PricingRun = {
  unitId: string;
  currency: string;
  occupancyPct: number;
  summary: string | null;
  aiUsed: boolean;
  /** Hvorfor AI ikke ble brukt selv om det var ønsket (f.eks. månedskvoten er brukt opp). */
  aiNote?: string | null;
  /** Områdedata som ble brukt (SSB-belegg og arrangementer i nærheten). */
  area?: AreaData | null;
  /** Sammenlignbare boliger som ble brukt. */
  comps?: CompData | null;
  suggestions: (PricedNight & { changed: boolean })[];
};

/** Regner ut forslag for en enhet og lagrer dem som ventende (pending). */
export async function runPricing(
  db: Db,
  opts: { orgId: string; unitId: string; days?: number; useAi?: boolean; caller: AiCaller | null; now?: Date; signal?: AbortSignal },
): Promise<PricingRun> {
  const days = Math.min(Math.max(opts.days ?? 180, 7), 365);
  const today = toISO(opts.now ?? new Date());
  const end = addDaysISO(today, days);
  const [ctx, settings] = await Promise.all([
    loadUnit(db, opts.orgId, opts.unitId),
    getPricingSettings(db, opts.orgId, opts.unitId),
  ]);

  // Vertens egne arrangementer. Mangler tabellen (migrasjon ikke kjørt), prises det uten.
  const hostEvents = await supabaseEventStore(db, opts.orgId)
    .list()
    .then((list) => eventsFor(list, ctx.property.id, today))
    .catch(() => []);

  // Bookingtakt fra egne bookinger: nye bookinger siste 30 dager mot de 30 før.
  const nowMs = (opts.now ?? new Date()).getTime();
  const paceRes = await db
    .from("bookings")
    .select("created_at")
    .eq("organization_id", opts.orgId)
    .eq("unit_id", opts.unitId)
    .in("status", ACTIVE_BOOKING)
    .gte("created_at", new Date(nowMs - 60 * 86_400_000).toISOString());
  const bookingPace = paceRes.error
    ? null
    : (paceRes.data ?? []).reduce(
        (acc, r) => {
          if (new Date(r.created_at as string).getTime() >= nowMs - 30 * 86_400_000) acc.last30++;
          else acc.previous30++;
          return acc;
        },
        { last30: 0, previous30: 0 },
      );

  const [cal, bookings] = await Promise.all([
    db
      .from("unit_calendar")
      .select("date, price, min_stay, closed")
      .eq("organization_id", opts.orgId)
      .eq("unit_id", opts.unitId)
      .gte("date", today)
      .lt("date", end),
    db
      .from("bookings")
      .select("check_in, check_out, status")
      .eq("organization_id", opts.orgId)
      .eq("unit_id", opts.unitId)
      .in("status", ACTIVE_BOOKING)
      .lt("check_in", end)
      .gt("check_out", addDaysISO(today, -1)),
  ]);
  if (cal.error) throw new PricingError(cal.error.message, 500);
  if (bookings.error) throw new PricingError(bookings.error.message, 500);

  // Netter verten har satt pris på selv. Automatikken lar dem være (org.settings.pricing_locks).
  const orgRow = await db.from("organizations").select("settings").eq("id", opts.orgId).maybeSingle();
  const locks = ((orgRow.data?.settings as { pricing_locks?: Record<string, string[]> } | null)?.pricing_locks ?? {})[ctx.property.id] ?? [];

  const currentPrices: Record<ISODate, number | null> = {};
  const closed = new Set<ISODate>();
  const currentMinStays: Record<ISODate, number | null> = {};
  for (const d of locks) closed.add(d);
  for (const row of cal.data ?? []) {
    currentPrices[row.date] = row.price == null ? null : Number(row.price);
    currentMinStays[row.date] = row.min_stay == null ? null : Number(row.min_stay);
    if (row.closed) closed.add(row.date);
  }
  const booked = new Set<ISODate>();
  for (const b of bookings.data ?? []) {
    for (let d = b.check_in as ISODate; d < b.check_out; d = addDaysISO(d, 1)) booked.add(d);
  }

  // Skidestinasjonen og gruppen med sammenlignbare boliger (samme sted, type og soverom).
  const ski = skiDestinationFor({ city: ctx.property.city, country: ctx.property.country, override: settings.rules.skiDestination });
  const compsPromise =
    settings.rules.comps.enabled && ctx.property.currency === "NOK"
      ? getComps(compGroupFor(ski, { bedrooms: ctx.property.bedrooms, propertyType: ctx.property.type }))
      : Promise.resolve(null);

  // Områdedata: SSB-belegg for regionen og arrangementer i nærheten. Feiler det, prises det uten.
  const area = await getAreaData(
    {
      city: ctx.property.city,
      country: ctx.property.country,
      regionOverride: settings.rules.areaRegion,
      lat: ctx.property.latitude == null ? null : Number(ctx.property.latitude),
      lng: ctx.property.longitude == null ? null : Number(ctx.property.longitude),
    },
    { from: today, to: addDaysISO(today, Math.min(days, 120)) },
    { signal: opts.signal },
  ).catch((err) => {
    console.warn("[pricing] områdedata feilet", (err as Error).message);
    return null;
  });

  const comps = await compsPromise;
  // Det AI-ens nettsøk har funnet for stedet. Søket går i en egen jobb; her leses bare funnene.
  const research = settings.rules.webSearch.enabled ? await getResearch(researchAreaFor({ city: ctx.property.city, country: ctx.property.country, ski }), { now: opts.now }) : null;

  const basePrice = Number(
    settings.rules.basePrice ?? ctx.ratePlan?.base_price ?? ctx.property.base_price ?? 0,
  );
  if (!basePrice || basePrice <= 0) throw new PricingError("Sett en grunnpris for eiendommen først");

  let nights = priceNights({
    today,
    days,
    basePrice,
    minPrice: settings.minPrice,
    maxPrice: settings.maxPrice,
    propertyType: ctx.property.type,
    rules: settings.rules,
    currentPrices,
    bookedNights: booked,
    closedNights: closed,
    defaultMinStay: ctx.ratePlan?.min_stay ?? ctx.property.min_nights,
    currentMinStays,
    events: hostEvents,
    area: areaDemandFrom(area),
    ski,
    comps,
  });

  const occPct = Math.round(occupancy(booked, today, settings.rules.occupancy.windowDays) * 100);
  let summary: string | null = null;
  const wantAi = (opts.useAi ?? settings.useAi) && isAiConfigured();
  let aiUsed = false;
  let aiNote: string | null = null;
  if (wantAi && nights.length) {
    try {
      const res = await aiAdjustPrices(
        nights,
        {
          propertyName: ctx.property.name,
          propertyType: ctx.property.type,
          city: ctx.property.city,
          region: ctx.property.region,
          country: ctx.property.country,
          maxGuests: ctx.property.max_guests,
          bedrooms: ctx.property.bedrooms,
          amenities: ctx.property.amenities ?? [],
          currency: ctx.property.currency,
          occupancyPct: occPct,
          minPrice: settings.minPrice,
          maxPrice: settings.maxPrice,
          bookingPace,
          hostEvents,
          area: aiArea(area),
          ski: ski ? { destination: ski.name, seasons: skiSeasonsBetween(ski, today, end) } : null,
          similarHomes: aiComps(comps),
          webPrices: ctx.property.currency === "NOK" ? aiWebPrices(research, guestsFor({ maxGuests: ctx.property.max_guests, bedrooms: ctx.property.bedrooms })) : null,
        },
        {
          caller: opts.caller,
          maxAdjustPct: settings.rules.aiMaxAdjustPct,
          roundTo: settings.rules.roundTo,
          signal: opts.signal,
          areaEvents: eventsForAi(area?.events.items ?? [], research),
        },
      );
      nights = res.nights;
      summary = res.summary || null;
      aiUsed = true;
    } catch (err) {
      // Regelprisene står seg alene hvis AI feiler. Er kvoten brukt opp, sier vi det i svaret (aiNote).
      if (err instanceof AiQuotaError) aiNote = err.message;
      else console.error("[pricing] AI-justering feilet, bruker regelpriser", err);
    }
  }

  const suggestions = nights.map((n) => ({ ...n, changed: n.price !== n.currentPrice || n.minStay != null }));

  // Erstatt ventende forslag for enheten.
  const del = await db
    .from("price_suggestions")
    .delete()
    .eq("organization_id", opts.orgId)
    .eq("unit_id", opts.unitId)
    .eq("status", "pending");
  if (del.error) throw new PricingError(del.error.message, 500);
  const rows = suggestions
    .filter((s) => s.changed)
    .map((s) => ({
      organization_id: opts.orgId,
      unit_id: opts.unitId,
      date: s.date,
      current_price: s.currentPrice,
      suggested_price: s.price,
      suggested_min_stay: s.minStay ?? null,
      currency: ctx.property.currency,
      source: s.reasons.some((r) => r.startsWith("AI:")) ? "ai" : "rules",
      reasons: s.reasons,
    }));
  for (let i = 0; i < rows.length; i += 500) {
    const ins = await db.from("price_suggestions").insert(rows.slice(i, i + 500));
    if (ins.error) throw new PricingError(ins.error.message, 500);
  }
  await db
    .from("pricing_settings")
    .upsert({ unit_id: opts.unitId, organization_id: opts.orgId, last_run_at: new Date().toISOString() }, { onConflict: "unit_id", ignoreDuplicates: false });

  return { unitId: opts.unitId, currency: ctx.property.currency, occupancyPct: occPct, summary, aiUsed, aiNote, area, comps, suggestions };
}

export async function listSuggestions(db: Db, orgId: string, unitId: string) {
  const { data, error } = await db
    .from("price_suggestions")
    .select("id, date, current_price, suggested_price, suggested_min_stay, currency, source, reasons")
    .eq("organization_id", orgId)
    .eq("unit_id", unitId)
    .eq("status", "pending")
    .order("date");
  if (error) throw new PricingError(error.message, 500);
  return (data ?? []).map((r) => ({
    id: r.id as string,
    date: r.date as string,
    currentPrice: r.current_price == null ? null : Number(r.current_price),
    suggestedPrice: Number(r.suggested_price),
    suggestedMinStay: r.suggested_min_stay as number | null,
    currency: r.currency as string,
    source: r.source as "rules" | "ai",
    reasons: r.reasons as string[],
  }));
}

/**
 * Skriver ventende forslag til unit_calendar og pusher priser/restriksjoner
 * til kanalene. dates = "all" tar alle ventende forslag for enheten.
 */
export async function applySuggestions(
  db: Db,
  opts: { orgId: string; unitId: string; dates: ISODate[] | "all"; userId?: string | null; source?: PriceChangeSource },
): Promise<{ applied: number; channels: { ok: boolean; warnings: string[] }[] }> {
  let q = db
    .from("price_suggestions")
    .select("id, date, current_price, suggested_price, suggested_min_stay, reasons")
    .eq("organization_id", opts.orgId)
    .eq("unit_id", opts.unitId)
    .eq("status", "pending");
  if (opts.dates !== "all") q = q.in("date", opts.dates);
  const { data, error } = await q;
  if (error) throw new PricingError(error.message, 500);
  const rows = data ?? [];
  if (!rows.length) return { applied: 0, channels: [] };

  const ratePlan = await db
    .from("rate_plans")
    .select("id")
    .eq("organization_id", opts.orgId)
    .eq("unit_id", opts.unitId)
    .eq("is_default", true)
    .maybeSingle();
  const ratePlanId = (ratePlan.data?.id as string | undefined) ?? null;

  const base = (r: (typeof rows)[number]) => ({
    unit_id: opts.unitId,
    organization_id: opts.orgId,
    date: r.date,
    rate_plan_id: ratePlanId,
    price: r.suggested_price,
  });
  const withMinStay = rows.filter((r) => r.suggested_min_stay != null).map((r) => ({ ...base(r), min_stay: r.suggested_min_stay }));
  const priceOnly = rows.filter((r) => r.suggested_min_stay == null).map(base);
  for (const batch of [withMinStay, priceOnly]) {
    for (let i = 0; i < batch.length; i += 500) {
      const up = await db.from("unit_calendar").upsert(batch.slice(i, i + 500), { onConflict: "unit_id,date" });
      if (up.error) throw new PricingError(up.error.message, 500);
    }
  }

  const upd = await db
    .from("price_suggestions")
    .update({
      status: "applied",
      decided_at: new Date().toISOString(),
      decided_by: opts.userId && opts.userId !== "demo" ? opts.userId : null,
    })
    .in("id", rows.map((r) => r.id));
  if (upd.error) throw new PricingError(upd.error.message, 500);

  // Prisloggen. Feiler den (f.eks. migrasjonen er ikke kjørt), er prisene likevel brukt.
  try {
    const unit = await db.from("units").select("property_id").eq("organization_id", opts.orgId).eq("id", opts.unitId).maybeSingle();
    const propertyId = unit.data?.property_id as string | undefined;
    if (propertyId) {
      await supabaseChangeStore(db, opts.orgId, opts.userId).add(
        rows.map((r) => ({
          propertyId,
          night: r.date as string,
          oldPrice: r.current_price == null ? null : Number(r.current_price),
          newPrice: Number(r.suggested_price),
          oldMinStay: null,
          newMinStay: (r.suggested_min_stay as number | null) ?? null,
          reasons: (r.reasons as string[] | null) ?? [],
          source: opts.source ?? "manual",
        })),
      );
    }
  } catch (err) {
    console.warn("[pricing] kunne ikke skrive prisloggen", (err as Error).message);
  }

  return { applied: rows.length, channels: await pushToChannels(opts.unitId) };
}

export async function rejectSuggestions(db: Db, opts: { orgId: string; unitId: string; dates: ISODate[] | "all"; userId?: string | null }) {
  let q = db
    .from("price_suggestions")
    .update({ status: "rejected", decided_at: new Date().toISOString(), decided_by: opts.userId && opts.userId !== "demo" ? opts.userId : null })
    .eq("organization_id", opts.orgId)
    .eq("unit_id", opts.unitId)
    .eq("status", "pending");
  if (opts.dates !== "all") q = q.in("date", opts.dates);
  const { error } = await q;
  if (error) throw new PricingError(error.message, 500);
}

/** Pusher oppdatert kalender til kanalene. Feiler stille hvis kanallaget ikke er satt opp. */
async function pushToChannels(unitId: string) {
  try {
    const { createChannelService, pushAvailabilityForUnit } = await import("@/lib/channels/service");
    const res = await pushAvailabilityForUnit(createChannelService(), unitId);
    return res.map((r) => ({ ok: r.ok, warnings: r.warnings }));
  } catch (err) {
    console.warn("[pricing] kunne ikke pushe til kanaler", (err as Error).message);
    return [{ ok: false, warnings: [(err as Error).message] }];
  }
}

/**
 * Cron: automatisk prising. Kjører for alle aktive enheter med modus "auto" (standard når verten
 * ikke har valgt noe) og bruker alle forslag med en gang. Grensene er vertens minste- og makspris og
 * maks endring per kjøring (rules.maxChangePct). Netter verten har satt pris på selv (pricing_locks)
 * røres ikke. Verten får beskjed etterpå på prissiden. Krever admin-klient.
 */
export async function runAutoPricing(admin: Db, now = new Date(), limits: { concurrency?: number; aiBudgetMs?: number; budgetMs?: number } = {}) {
  const { concurrency = 6, aiBudgetMs = 170_000, budgetMs = 250_000 } = limits;
  const started = Date.now();
  await purgeOldComps(admin, now);
  const [units, settings] = await Promise.all([
    admin.from("units").select("id, organization_id").eq("is_active", true),
    admin.from("pricing_settings").select("unit_id, mode, last_run_at"),
  ]);
  if (units.error) throw new PricingError(units.error.message, 500);
  if (settings.error) throw new PricingError(settings.error.message, 500);
  const modeOf = new Map((settings.data ?? []).map((r) => [r.unit_id as string, r.mode as string]));
  // Eldste kjøring først, så de som eventuelt ikke rekkes i kveld står først i køen neste gang.
  const lastRun = new Map((settings.data ?? []).map((r) => [r.unit_id as string, (r.last_run_at as string | null) ?? ""]));
  const rows = (units.data ?? [])
    .filter((u) => (modeOf.get(u.id as string) ?? DEFAULT_SETTINGS.mode) === "auto")
    .sort((a, b) => (lastRun.get(a.id as string) ?? "").localeCompare(lastRun.get(b.id as string) ?? ""));
  const results: { unitId: string; ok: boolean; applied?: number; ai?: boolean; error?: string }[] = [];
  const queue = [...rows];
  const one = async (u: (typeof rows)[number]) => {
    const elapsed = Date.now() - started;
    if (elapsed > budgetMs) {
      results.push({ unitId: u.id as string, ok: false, error: "Rakk ikke denne gangen, tas først i neste kjøring" });
      return;
    }
    // AI-en er det som tar tid. Når tiden begynner å renne ut, får resten regelprisene.
    const withAi = elapsed < aiBudgetMs;
    const row = { unit_id: u.id as string, organization_id: u.organization_id as string };
    try {
      const run = await runPricing(admin, { orgId: row.organization_id, unitId: row.unit_id, caller: systemCaller(admin, row.organization_id), now, ...(withAi ? {} : { useAi: false }) });
      const pending = await listSuggestions(admin, row.organization_id, row.unit_id);
      const res = pending.length ? await applySuggestions(admin, { orgId: row.organization_id, unitId: row.unit_id, dates: "all", source: "cron" }) : { applied: 0 };
      results.push({ unitId: row.unit_id, ok: true, applied: res.applied, ai: run.aiUsed });
    } catch (err) {
      results.push({ unitId: row.unit_id, ok: false, error: (err as Error).message });
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
      for (let u = queue.shift(); u; u = queue.shift()) await one(u);
    }),
  );
  return results;
}

