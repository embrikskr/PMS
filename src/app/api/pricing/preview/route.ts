import { NextResponse } from "next/server";
import { z } from "zod";
import { getAiCaller } from "@/lib/ai/auth";
import { isAiConfigured } from "@/lib/ai/client";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import { jsonError } from "@/lib/server/org-route";
import { aiAdjustPrices } from "@/lib/pricing/ai";
import { toISO } from "@/lib/pricing/dates";
import { isLocale } from "@/i18n/config";
import { localizeReasons, occupancy, priceNights } from "@/lib/pricing/engine";
import { pricingErrorResponse } from "@/lib/pricing/http";
import { PricingRules } from "@/lib/pricing/settings";
import { addDaysISO } from "@/lib/pricing/dates";
import { aiArea, areaDemandFrom } from "@/lib/pricing/market/area";
import { getAreaData } from "@/lib/pricing/market";
import { getComps } from "@/lib/pricing/market/airroi";
import { aiComps, compGroupFor } from "@/lib/pricing/market/comps";
import { aiWebPrices, eventsForAi, guestsFor, researchAreaFor } from "@/lib/pricing/market/research";
import { getResearch } from "@/lib/pricing/market/research-run";
import { skiDestinationFor, skiSeasonsBetween } from "@/lib/pricing/market/ski";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const Input = z.object({
  basePrice: z.number().positive(),
  minPrice: z.number().positive().nullable().optional(),
  maxPrice: z.number().positive().nullable().optional(),
  propertyType: z.string().max(30).nullable().optional(),
  propertyName: z.string().max(200).optional(),
  bedrooms: z.number().int().min(0).max(50).nullable().optional(),
  maxGuests: z.number().int().min(1).max(100).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  country: z.string().max(40).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  /** false = ikke hent arrangementer (sparer Ticketmaster-kall når bare prisene trengs). */
  withEvents: z.boolean().default(true),
  currency: z.string().max(3).default("NOK"),
  days: z.number().int().min(7).max(365).default(90),
  rules: PricingRules.default(PricingRules.parse({})),
  currentPrices: z.record(isoDate, z.number().nullable()).default({}),
  bookedNights: z.array(isoDate).max(400).default([]),
  /** Netter verten har satt pris på selv: prises ikke. */
  lockedNights: z.array(isoDate).max(400).default([]),
  currentMinStays: z.record(isoDate, z.number().int().min(1).max(60)).default({}),
  defaultMinStay: z.number().int().min(1).max(60).optional(),
  useAi: z.boolean().default(false),
  /** Vertens egne arrangementer. Eneste kilde til arrangementer i prismotoren. */
  events: z
    .array(z.object({ name: z.string().min(1).max(80), from: isoDate, to: isoDate, adjustPct: z.number().min(-80).max(300) }))
    .max(200)
    .default([]),
  /** Bookingtakt fra egne bookinger (nye bookinger siste 30 dager og de 30 før). */
  bookingPace: z.object({ last30: z.number().int().min(0), previous30: z.number().int().min(0) }).nullable().optional(),
});

/**
 * POST /api/pricing/preview – regner priser uten å lagre noe. Brukes av
 * prissiden i demomodus og for "hva om"-forhåndsvisning av regler.
 */
export async function POST(req: Request) {
  const caller = await getAiCaller(req);
  if (!caller) return jsonError(401, "Du må være innlogget.", "unauthorized");
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Ugyldig JSON.", "invalid_json");
  }
  const parsed = Input.safeParse(body);
  if (!parsed.success) return jsonError(400, "Ugyldig input.", "invalid_input", { issues: z.treeifyError(parsed.error) });
  const input = parsed.data;
  const today = toISO(new Date());
  const booked = new Set(input.bookedNights);
  // Dashbordspråket (?lang=sv). Regelmotoren og AI-en får norske begrunnelser som før; bare svaret oversettes.
  const lang = new URL(req.url).searchParams.get("lang");
  const locale = isLocale(lang) ? lang : "nb";

  try {
    // Områdedata (SSB-belegg for regionen, arrangementer i nærheten). Feiler det, prises det uten.
    const ski = skiDestinationFor({ city: input.city, country: input.country, override: input.rules.skiDestination });
    const compsPromise =
      input.rules.comps.enabled && input.currency === "NOK" ? getComps(compGroupFor(ski, { bedrooms: input.bedrooms, propertyType: input.propertyType })) : Promise.resolve(null);
    const area = await getAreaData(
      { city: input.city, country: input.country, regionOverride: input.rules.areaRegion, lat: input.latitude, lng: input.longitude },
      { from: today, to: addDaysISO(today, Math.min(input.days, 120)) },
      { signal: req.signal, events: input.withEvents || input.useAi },
    ).catch(() => null);
    const comps = await compsPromise;
    const research = input.rules.webSearch.enabled ? await getResearch(researchAreaFor({ city: input.city, country: input.country, ski })) : null;
    const engineInput = { ...input, today, bookedNights: booked, closedNights: new Set(input.lockedNights), area: areaDemandFrom(area), ski, comps };
    let nights = priceNights(engineInput);
    const occPct = Math.round(occupancy(booked, today, input.rules.occupancy.windowDays) * 100);
    let summary: string | null = null;
    let aiUsed = false;
    if (input.useAi && isAiConfigured() && nights.length) {
      const limit = checkRateLimit(`pricing:${caller.userId}`);
      if (!limit.ok) return jsonError(429, "For mange prisberegninger. Prøv igjen om litt.", "rate_limited");
      const res = await aiAdjustPrices(
        nights,
        {
          propertyName: input.propertyName ?? "Utleieenhet",
          propertyType: input.propertyType,
          city: input.city,
          currency: input.currency,
          occupancyPct: occPct,
          minPrice: input.minPrice,
          maxPrice: input.maxPrice,
          bookingPace: input.bookingPace ?? null,
          hostEvents: input.events,
          area: aiArea(area),
          ski: ski ? { destination: ski.name, seasons: skiSeasonsBetween(ski, today, addDaysISO(today, input.days)) } : null,
          similarHomes: aiComps(comps),
          webPrices: input.currency === "NOK" ? aiWebPrices(research, guestsFor(input)) : null,
        },
        { caller, maxAdjustPct: input.rules.aiMaxAdjustPct, roundTo: input.rules.roundTo, signal: req.signal, areaEvents: eventsForAi(area?.events.items ?? [], research) },
      );
      nights = res.nights;
      summary = res.summary || null;
      aiUsed = true;
    }
    return NextResponse.json({
      currency: input.currency,
      occupancyPct: occPct,
      summary,
      aiUsed,
      area,
      comps,
      research,
      suggestions: localizeReasons(nights, engineInput, locale).map((n) => ({ ...n, changed: n.price !== n.currentPrice || n.minStay != null })),
    });
  } catch (err) {
    return pricingErrorResponse(err);
  }
}
