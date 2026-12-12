/**
 * Rene beslutningsregler for AI-svar (ingen database), så de kan testes.
 *
 * To nivåer (Embrik, des. 2026 – full autopilot er fjernet):
 * - "Forslag" (mode off/draft): AI lager bare utkast, verten sender.
 * - "Halvautomatisk" (mode "auto" i databasen): AI svarer selv bare på enkle
 *   spørsmål (wifi, parkering, inn-/utsjekk, veibeskrivelse). Alt annet blir utkast.
 */
import type { AutopilotSettings } from "./settings";

export type Confidence = "high" | "medium" | "low";

export const SIMPLE_TOPICS = ["wifi", "parking", "checkin", "checkout", "directions"] as const;
export type Topic = (typeof SIMPLE_TOPICS)[number] | "other";

export function isSimpleTopic(topic: string | null | undefined): boolean {
  return (SIMPLE_TOPICS as readonly string[]).includes(topic ?? "");
}

export type Decision =
  | { action: "draft"; reason: string }
  | { action: "send"; scheduledFor: Date; reason: string };

const RANK: Record<Confidence, number> = { high: 3, medium: 2, low: 1 };

/** Lokal klokketid (HH:MM) i en tidssone. */
export function localTime(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
}

export function inQuietHours(date: Date, timeZone: string, start?: string | null, end?: string | null): boolean {
  if (!start || !end) return false;
  const t = localTime(date, timeZone);
  const s = start.slice(0, 5);
  const e = end.slice(0, 5);
  return s <= e ? t >= s && t < e : t >= s || t < e;
}

/** Neste tidspunkt etter stille timer (sjekker i 15-minutterssteg, maks ett døgn). */
export function nextAllowedTime(from: Date, timeZone: string, start?: string | null, end?: string | null): Date {
  let t = new Date(from);
  for (let i = 0; i < 96 && inQuietHours(t, timeZone, start, end); i++) t = new Date(t.getTime() + 15 * 60_000);
  return t;
}

export function decide(opts: {
  settings: AutopilotSettings;
  /** Samtalen har halvautomatisk slått på manuelt (conversations.ai_autopilot). */
  conversationAutopilot: boolean;
  ai: { needsHost: boolean; confidence: Confidence; topic?: string | null };
  bookingStatus: string | null;
  autoRepliesToday: number;
  now: Date;
  timeZone: string;
}): Decision {
  const { settings, ai } = opts;
  const mode = opts.conversationAutopilot ? "auto" : settings.mode;
  if (mode !== "auto") return { action: "draft", reason: "Står på forslag" };
  if (!isSimpleTopic(ai.topic)) return { action: "draft", reason: "Ikke et enkelt spørsmål, verten svarer" };
  if (ai.needsHost) return { action: "draft", reason: "Trenger vertens vurdering" };
  if (RANK[ai.confidence] < RANK[settings.minConfidence]) return { action: "draft", reason: "For lav sikkerhet til å sende automatisk" };
  if (opts.bookingStatus === "cancelled" || opts.bookingStatus === "no_show") {
    return { action: "draft", reason: "Bookingen er avlyst" };
  }
  if (opts.autoRepliesToday >= settings.maxAutoRepliesPerDay) {
    return { action: "draft", reason: "Grensen for automatiske svar i dag er nådd" };
  }
  const earliest = new Date(opts.now.getTime() + settings.replyDelayMinutes * 60_000);
  const scheduledFor = nextAllowedTime(earliest, opts.timeZone, settings.quietHoursStart, settings.quietHoursEnd);
  return {
    action: "send",
    scheduledFor,
    reason: scheduledFor.getTime() > earliest.getTime() ? "Sendes etter stille timer" : "Sendt automatisk",
  };
}

/** Skal dørkode, nøkkelboks og wifi være med i fakta AI-en ser? */
export function mayShareAccessInfo(opts: {
  bookingStatus: string | null;
  checkIn: string | null;
  checkOut: string | null;
  today: string;
  daysBefore: number;
}): boolean {
  if (!opts.checkIn || !opts.checkOut) return false;
  if (opts.bookingStatus !== "confirmed" && opts.bookingStatus !== "checked_in") return false;
  const ci = Date.parse(`${opts.checkIn}T00:00:00Z`);
  const co = Date.parse(`${opts.checkOut}T00:00:00Z`);
  const t = Date.parse(`${opts.today}T00:00:00Z`);
  return t >= ci - opts.daysBefore * 86_400_000 && t <= co;
}
