import { z } from "zod";
import type { AiCaller } from "@/lib/ai/auth";
import { BRAND_VOICE, dataBlock } from "@/lib/ai/prompts";
import { generateStructured } from "@/lib/ai/run";
import { weekday, type ISODate } from "./dates";
import type { PricedNight } from "./engine";

const WEEKDAYS = ["søn", "man", "tir", "ons", "tor", "fre", "lør"];

const AiAdjustments = z.object({
  adjustments: z
    .array(
      z.object({
        date: z.string().describe("YYYY-MM-DD, må være en av datoene i listen."),
        price: z.number().describe("Ny anbefalt pris."),
        reason: z.string().describe("Kort begrunnelse på norsk, maks 12 ord."),
      }),
    )
    .describe("Bare datoer der du har en tydelig grunn til å avvike fra regelprisen. Tom liste er helt greit."),
  summary: z.string().describe("1–2 setninger på norsk om prisbildet for perioden."),
});

export type AiPricingContext = {
  propertyName: string;
  propertyType?: string | null;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  maxGuests?: number | null;
  bedrooms?: number | null;
  amenities?: string[];
  currency: string;
  occupancyPct: number;
  minPrice?: number | null;
  maxPrice?: number | null;
};

/**
 * Lar Claude se over regelprisene og justere enkeltdatoer (arrangementer,
 * skiferie, konserter, messer, lokale høytider). Justeringer holdes innenfor
 * ±maxAdjustPct av regelprisen og vertens min/maks.
 */
export async function aiAdjustPrices(
  nights: PricedNight[],
  ctx: AiPricingContext,
  opts: { caller: AiCaller | null; maxAdjustPct: number; roundTo: number; signal?: AbortSignal },
): Promise<{ nights: PricedNight[]; summary: string }> {
  if (!nights.length) return { nights, summary: "" };
  const byDate = new Map(nights.map((n) => [n.date, n]));
  const table = nights
    .map((n) => `${n.date} ${WEEKDAYS[weekday(n.date)]} regel=${n.price} nå=${n.currentPrice} (${n.reasons.join("; ")})`)
    .join("\n");

  const out = await generateStructured({
    task: "pricing",
    caller: opts.caller,
    signal: opts.signal,
    schema: AiAdjustments,
    effort: "medium",
    maxTokens: 12000,
    system: `${BRAND_VOICE}

Oppgave: du er revenue manager for nordisk korttidsutleie. En regelmotor har satt nattpriser for ledige netter. Se over listen og juster bare datoer der du har en konkret grunn: kjente arrangementer, festivaler, messer, idrettsarrangementer, skiferie eller skolestart i nabolandene, lokale høytider, eller mønstre regelmotoren ikke fanger.
Ikke juster bare for å justere. Hold hver justering innenfor ±${opts.maxAdjustPct} % av regelprisen. Er du usikker på om et arrangement finnes på datoen, la være.`,
    messages: [
      {
        role: "user",
        content: [
          dataBlock("eiendom", ctx),
          dataBlock("ledige_netter", table),
        ].join("\n\n"),
      },
    ],
  });

  const round = (n: number) => Math.max(opts.roundTo, Math.round(n / opts.roundTo) * opts.roundTo);
  const result = nights.map((n) => ({ ...n, reasons: [...n.reasons] }));
  const resultByDate = new Map(result.map((n) => [n.date, n]));
  for (const adj of out.adjustments) {
    const base = byDate.get(adj.date as ISODate);
    const target = resultByDate.get(adj.date as ISODate);
    if (!base || !target || !Number.isFinite(adj.price) || adj.price <= 0) continue;
    const lo = Math.max(base.price * (1 - opts.maxAdjustPct / 100), ctx.minPrice ?? 0);
    const hi = Math.min(base.price * (1 + opts.maxAdjustPct / 100), ctx.maxPrice ?? Number.POSITIVE_INFINITY);
    const price = round(Math.min(hi, Math.max(lo, adj.price)));
    if (price === base.price) continue;
    target.price = price;
    target.reasons.push(`AI: ${adj.reason.slice(0, 120)}`);
  }
  return { nights: result, summary: out.summary };
}
