import { z } from "zod";

const pct = (min: number, max: number) => z.number().min(min).max(max);

export const HolidayKeys = [
  "easter",
  "winterBreak",
  "christmas",
  "newYear",
  "summerHoliday",
  "may17",
  "ascension",
  "whitsun",
  "autumnBreak",
] as const;
export type HolidayKey = (typeof HolidayKeys)[number];

export const PricingRules = z.object({
  /** Grunnpris per natt. Mangler den, brukes prisplanens eller eiendommens grunnpris. */
  basePrice: z.number().positive().optional(),
  /** Tillegg for netter som starter fredag og lørdag. */
  weekendUpliftPct: pct(-50, 200).default(15),
  weekendNights: z.array(z.number().int().min(0).max(6)).default([5, 6]),
  /** Egne sesonger (MM-DD), f.eks. høysesong for en fjellhytte. */
  seasons: z
    .array(
      z.object({
        name: z.string().max(60),
        from: z.string().regex(/^\d{2}-\d{2}$/),
        to: z.string().regex(/^\d{2}-\d{2}$/),
        adjustPct: pct(-80, 300),
      }),
    )
    .max(20)
    .default([]),
  /** Overstyr innebygde nordiske høytider (prosent). Mangler nøkkel = standard for eiendomstypen. */
  holidays: z.partialRecord(z.enum(HolidayKeys), pct(-80, 300)).default({}),
  lastMinute: z
    .object({ days: z.number().int().min(0).max(60), discountPct: pct(0, 80) })
    .default({ days: 7, discountPct: 10 }),
  farOut: z
    .object({ days: z.number().int().min(30).max(540), upliftPct: pct(0, 100) })
    .default({ days: 150, upliftPct: 5 }),
  occupancy: z
    .object({ targetPct: pct(10, 100), maxAdjustPct: pct(0, 50), windowDays: z.number().int().min(7).max(90) })
    .default({ targetPct: 65, maxAdjustPct: 10, windowDays: 30 }),
  orphanGaps: z
    .object({ enabled: z.boolean(), maxGapNights: z.number().int().min(1).max(5), discountPct: pct(0, 60) })
    .default({ enabled: true, maxGapNights: 2, discountPct: 10 }),
  /** Avrunding, f.eks. 10 = nærmeste tikrone. */
  roundTo: z.number().int().min(1).max(1000).default(10),
  /** Maks endring fra nåværende pris per natt, så prisene ikke hopper for mye på én gang. */
  maxChangePct: pct(5, 100).default(30),
  /** AI kan justere regelprisen med maks så mange prosent. */
  aiMaxAdjustPct: pct(0, 50).default(20),
  /**
   * Etterspørsel i området (SSB-hotellbelegg per måned i reiselivsregionen). strengthPct = hvor mye
   * av forskjellen mot årssnittet som slår inn på prisen, maxAdjustPct = tak. Vertens egne sesonger vinner.
   */
  area: z
    .object({ enabled: z.boolean(), strengthPct: pct(0, 100), maxAdjustPct: pct(0, 60) })
    .default({ enabled: true, strengthPct: 50, maxAdjustPct: 25 }),
  /**
   * Anbefalt minimum netter. Høysesong (høytid/egen sesong på minst +15 % eller områdeindeks over
   * highSeasonIndex) og helgenetter kan kreve flere netter; nær ankomst og i hull slippes kravet ned.
   */
  minStay: z
    .object({
      enabled: z.boolean(),
      highSeasonNights: z.number().int().min(1).max(30),
      highSeasonIndex: z.number().min(1.05).max(3),
      weekendNights: z.number().int().min(1).max(14),
      lastMinuteDays: z.number().int().min(0).max(30),
      lastMinuteNights: z.number().int().min(1).max(14),
    })
    .default({ enabled: true, highSeasonNights: 3, highSeasonIndex: 1.25, weekendNights: 2, lastMinuteDays: 3, lastMinuteNights: 1 }),
  /**
   * Prisene i en gruppe sammenlignbare boliger (samme sted, type og soverom) gjennom året. Når vi har tall,
   * brukes de i stedet for hotellbelegget. strengthPct = hvor mye av forskjellen mot årssnittet som slår inn.
   */
  comps: z
    .object({ enabled: z.boolean(), strengthPct: pct(0, 100), maxAdjustPct: pct(0, 100) })
    .default({ enabled: true, strengthPct: 70, maxAdjustPct: 40 }),
  /** Skisesongen på destinasjonen. seasonPct brukes bare når vi mangler markedstall; stengte heiser stopper vinterpåslaget. */
  ski: z.object({ enabled: z.boolean(), seasonPct: pct(0, 100) }).default({ enabled: true, seasonPct: 10 }),
  /** Vinterferie i Danmark, Sverige og Nederland. Gjelder bare skidestinasjoner. */
  foreignBreaks: z
    .object({ enabled: z.boolean(), dk: pct(0, 200), se: pct(0, 200), nl: pct(0, 200) })
    .default({ enabled: true, dk: 15, se: 10, nl: 10 }),
  /** AI-ens nettsøk etter arrangementer og priser i nærheten. */
  webSearch: z.object({ enabled: z.boolean() }).default({ enabled: true }),
  /** Skidestinasjon valgt av verten (f.eks. "trysil"), "none" = ingen. Tom = finnes ut fra stedet. */
  skiDestination: z.string().regex(/^[a-z]{1,30}$/).optional(),
  /** SSB-region valgt av verten (f.eks. "34105" Trysil). Tom = finnes ut fra stedet. */
  areaRegion: z.string().regex(/^\d{5}$/).optional(),
});
export type PricingRules = z.infer<typeof PricingRules>;

/** auto = «Automatisk» (standard): prisene endres selv innenfor grensene, verten får beskjed etterpå. suggest = bare forslag. */
export const PricingMode = z.enum(["off", "suggest", "auto"]);
export type PricingMode = z.infer<typeof PricingMode>;

export const PricingSettingsInput = z.object({
  mode: PricingMode.default("auto"),
  useAi: z.boolean().default(true),
  minPrice: z.number().positive().nullable().optional(),
  maxPrice: z.number().positive().nullable().optional(),
  rules: PricingRules.default(PricingRules.parse({})),
});
export type PricingSettings = z.infer<typeof PricingSettingsInput>;

/** Prisregler per eiendom slik dashbordet lagrer dem (org.settings.pricing_rules[eiendoms-id]). */
export const PropertyPricingRules = z.object({
  minPrice: z.number().positive().max(1_000_000).nullable().optional(),
  maxPrice: z.number().positive().max(1_000_000).nullable().optional(),
  useAi: z.boolean().optional(),
  rules: PricingRules,
});
export type PropertyPricingRules = z.infer<typeof PropertyPricingRules>;

export function parseRules(raw: unknown): PricingRules {
  const parsed = PricingRules.safeParse(raw ?? {});
  return parsed.success ? parsed.data : PricingRules.parse({});
}

export const DEFAULT_SETTINGS: PricingSettings = PricingSettingsInput.parse({});
