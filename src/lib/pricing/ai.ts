import { z } from "zod";
import type { AiCaller } from "@/lib/ai/auth";
import { BRAND_VOICE, dataBlock } from "@/lib/ai/prompts";
import { generateStructured } from "@/lib/ai/run";
import { AI_PRICING_TASK, nightTable, type AiPricingContext } from "./ai-context";
import type { ISODate } from "./dates";
import type { PricedNight } from "./engine";
import type { AreaEvent } from "./market/area";

export type { AiPricingContext } from "./ai-context";

const AiAdjustments = z.object({
  adjustments: z
    .array(
      z.object({
        date: z.string().describe("YYYY-MM-DD, må være en av datoene i listen."),
        price: z.number().describe("Ny anbefalt pris."),
        reason: z.string().describe("Kort begrunnelse på norsk, maks 12 ord. Bare forhold som står i dataene."),
      }),
    )
    .describe("Bare datoer der dataene gir en tydelig grunn til å avvike fra regelprisen. Tom liste er helt greit."),
  summary: z.string().describe("1–2 setninger på norsk om prisbildet for perioden, bare basert på dataene du fikk."),
});

/**
 * Lar Claude se over regelprisene og justere enkeltdatoer ut fra de samme
 * dataene som regelmotoren har. Justeringer holdes innenfor ±maxAdjustPct av
 * regelprisen og vertens min/maks.
 */
export async function aiAdjustPrices(
  nights: PricedNight[],
  ctx: AiPricingContext,
  opts: { caller: AiCaller | null; maxAdjustPct: number; roundTo: number; signal?: AbortSignal; areaEvents?: AreaEvent[] },
): Promise<{ nights: PricedNight[]; summary: string }> {
  if (!nights.length) return { nights, summary: "" };
  const byDate = new Map(nights.map((n) => [n.date, n]));
  const table = nightTable(nights, opts.areaEvents);

  const out = await generateStructured({
    task: "pricing",
    caller: opts.caller,
    signal: opts.signal,
    schema: AiAdjustments,
    effort: "medium",
    maxTokens: 12000,
    system: `${BRAND_VOICE}

${AI_PRICING_TASK}
Hold hver justering innenfor ±${opts.maxAdjustPct} % av regelprisen.`,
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
