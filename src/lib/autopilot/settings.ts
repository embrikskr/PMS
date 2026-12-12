import { z } from "zod";

const time = z
  .string()
  .regex(/^\d{2}:\d{2}(:\d{2})?$/)
  .nullable()
  .optional();

export const AutopilotSettingsInput = z.object({
  /** off/draft = «Forslag», auto = «Halvautomatisk» (bare enkle spørsmål sendes selv). */
  mode: z.enum(["off", "draft", "auto"]).default("off"),
  minConfidence: z.enum(["high", "medium"]).default("high"),
  replyDelayMinutes: z.number().int().min(0).max(240).default(2),
  quietHoursStart: time,
  quietHoursEnd: time,
  maxAutoRepliesPerDay: z.number().int().min(1).max(50).default(6),
  shareAccessInfoDaysBefore: z.number().int().min(0).max(30).default(2),
  signature: z.string().max(200).nullable().optional(),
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
  };
}
