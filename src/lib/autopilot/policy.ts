/**
 * Rene beslutningsregler for AI-svar (ingen database), så de kan testes.
 *
 * Kunden velger nivå per tema (src/lib/autopilot/topics.ts): av, forslag eller «sender selv».
 * Et svar sendes bare selv når temaet står på «sender selv» og alle vilkårene i SEMI_AUTO_RULES
 * er oppfylt. Klager, skader, refusjon og datoendringer kan aldri sendes uten et menneske.
 */
import type { AutopilotSettings } from "./settings";
import { topicLevel } from "./topics";

export { isSimpleTopic, SIMPLE_TOPICS, type Topic } from "./topics";

export type Confidence = "high" | "medium" | "low";

/** Vilkårene for at et svar sendes uten godkjenning. Vises i UI. */
export const SEMI_AUTO_RULES = [
  "Gjesten spør om et tema du har latt AI svare på selv.",
  "Svaret står i dataene dine. Mangler noe, blir det et forslag til deg.",
  "Bookingen er bekreftet.",
  "AI-en er sikker på svaret og mener ikke at du bør se på det.",
  "Maks antall automatiske svar per samtale per døgn er ikke nådd, og det er ikke stille timer.",
] as const;

/** Det som alltid venter på verten, uansett nivå. */
export const ALWAYS_HOST = "Klager, skader, refusjon, rabatt, endring av datoer, tidlig innsjekk og sen utsjekk venter alltid på deg.";

export type Decision =
  | { action: "skip"; reason: string }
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
  /** Utdatert: bryteren per samtale kan ikke lenger overstyre organisasjonens nivå. Ignoreres. */
  conversationAutopilot?: boolean;
  ai: { needsHost: boolean; confidence: Confidence; topic?: string | null };
  /** Meldingen inneholder ord som tyder på klage, skade, refusjon e.l. (isSensitive). */
  sensitive?: boolean;
  bookingStatus: string | null;
  autoRepliesToday: number;
  now: Date;
  timeZone: string;
}): Decision {
  const { settings, ai } = opts;
  // Bare organisasjonens (eller eiendommens) nivå teller, aldri bryteren per samtale.
  const level = topicLevel(settings, opts.sensitive ? "other" : ai.topic);
  if (level === "off") return { action: "skip", reason: "AI er av for dette temaet" };
  if (opts.sensitive) return { action: "draft", reason: "Klage, skade, refusjon eller endring: verten svarer" };
  if (level !== "auto") return { action: "draft", reason: "Temaet står på forslag" };
  if (ai.needsHost) return { action: "draft", reason: "Trenger vertens vurdering" };
  if (RANK[ai.confidence] < RANK[settings.minConfidence]) return { action: "draft", reason: "For lav sikkerhet til å sende automatisk" };
  if (opts.bookingStatus === "cancelled" || opts.bookingStatus === "no_show") {
    return { action: "draft", reason: "Bookingen er avlyst" };
  }
  if (opts.bookingStatus !== "confirmed" && opts.bookingStatus !== "checked_in") {
    return { action: "draft", reason: "Ingen bekreftet booking, verten svarer" };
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
