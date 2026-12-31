import { z } from "zod";
import { AUTO_TOPICS, LEVELS, type AutoTopic, type CleaningLevels } from "./topics";

const time = z
  .string()
  .regex(/^\d{2}:\d{2}(:\d{2})?$/)
  .nullable()
  .optional();

const level = z.enum(LEVELS);

/** Lagrede temanivåer. Ukjente nøkler fjernes, og «other» kan aldri bli auto. */
export const TopicLevelsInput = z.object({
  ...(Object.fromEntries(AUTO_TOPICS.map((t) => [t, level.optional()])) as Record<AutoTopic, z.ZodOptional<typeof level>>),
  other: z.enum(["off", "draft"]).optional(),
});

export const CleaningLevelsInput = z.object({
  remind: level.default("off"),
  remindAfterMinutes: z.number().int().min(0).max(480).default(60),
  questions: level.default("off"),
  delay: z.enum(["off", "auto"]).default("off"),
  delayBeforeMinutes: z.number().int().min(0).max(480).default(60),
});
export const DEFAULT_CLEANING: CleaningLevels = CleaningLevelsInput.parse({});

export const AutopilotSettingsInput = z.object({
  /** Hovedbryter: av, bare forslag, eller auto (temaene i `topics` avgjør hva som sendes selv). */
  mode: z.enum(["off", "draft", "auto"]).default("off"),
  minConfidence: z.enum(["high", "medium"]).default("high"),
  replyDelayMinutes: z.number().int().min(0).max(240).default(2),
  quietHoursStart: time,
  quietHoursEnd: time,
  maxAutoRepliesPerDay: z.number().int().min(1).max(50).default(6),
  shareAccessInfoDaysBefore: z.number().int().min(0).max(30).default(2),
  signature: z.string().max(200).nullable().optional(),
  topics: TopicLevelsInput.default({}),
  cleaning: CleaningLevelsInput.default(DEFAULT_CLEANING),
});
export type AutopilotSettings = z.infer<typeof AutopilotSettingsInput>;

export const DEFAULT_AUTOPILOT: AutopilotSettings = AutopilotSettingsInput.parse({});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function rowToSettings(r: any): AutopilotSettings {
  return {
    mode: r.mode,
    minConfidence: r.min_confidence,
    replyDelayMinutes: r.reply_delay_minutes,
    quietHoursStart: r.quiet_hours_start,
    quietHoursEnd: r.quiet_hours_end,
    maxAutoRepliesPerDay: r.max_auto_replies_per_day,
    shareAccessInfoDaysBefore: r.share_access_info_days_before,
    signature: r.signature,
    topics: TopicLevelsInput.catch({}).parse(r.topics ?? {}),
    cleaning: CleaningLevelsInput.catch(DEFAULT_CLEANING).parse(r.cleaning ?? {}),
  };
}

export function settingsToRow(s: AutopilotSettings) {
  return {
    mode: s.mode,
    min_confidence: s.minConfidence,
    reply_delay_minutes: s.replyDelayMinutes,
    quiet_hours_start: s.quietHoursStart ?? null,
    quiet_hours_end: s.quietHoursEnd ?? null,
    max_auto_replies_per_day: s.maxAutoRepliesPerDay,
    share_access_info_days_before: s.shareAccessInfoDaysBefore,
    signature: s.signature ?? null,
    topics: s.topics,
    cleaning: s.cleaning,
  };
}
