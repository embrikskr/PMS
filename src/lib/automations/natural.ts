/**
 * «Lag automasjon med vanlige ord»: tekst → utkast til automasjon.
 * Med AI satt opp brukes Claude; ellers en enkel regelbasert tolkning.
 */
import { z } from "zod";
import type { Action, AutomationInput, Condition, Trigger } from "./types";

const NUM: Record<string, number> = { en: 1, ett: 1, én: 1, to: 2, tre: 3, fire: 4, fem: 5, seks: 6, sju: 7, syv: 7, åtte: 8, ni: 9, ti: 10, fjorten: 14 };

function number(s: string): number | null {
  if (/^\d+$/.test(s)) return Number(s);
  return NUM[s.toLowerCase()] ?? null;
}

/** Hilsen, signatur og plassholder i meldingsutkastet (dashbordets språk). Standard er norsk. */
export interface DraftWording {
  placeholder: (topic: string) => string;
  greeting: string;
  signoff: string;
}

const NB_WORDING: DraftWording = {
  placeholder: (topic) => `[Skriv ${topic || "meldingen"} her]`,
  greeting: "Hei {{guest.first_name}}!",
  signoff: "Hilsen {{host.name}}",
};

/** Regelbasert tolkning. Forstår norske formuleringer; andre språk gir et enkelt utkast verten må se over. */
export function draftFromText(text: string, wording: DraftWording = NB_WORDING): AutomationInput {
  const t = text.toLowerCase();
  let trigger: Trigger = { type: "booking_created" };
  const rel = t.match(/(\d+|en|ett|én|to|tre|fire|fem|seks|sju|syv|åtte|ni|ti|fjorten)\s+(dag|dager|døgn|uke|uker)\s+(før|etter)\s+(innsjekk|ankomst|utsjekk|avreise)/);
  const at = t.match(/kl(?:okka|\.)?\s*(\d{1,2})(?:[:.](\d{2}))?/);
  const time = at ? `${at[1].padStart(2, "0")}:${at[2] ?? "00"}` : null;
  if (rel) {
    const n = (number(rel[1]) ?? 1) * (rel[2].startsWith("uke") ? 7 : 1);
    const type = /innsjekk|ankomst/.test(rel[4]) ? "check_in" : "check_out";
    trigger = { type, offsetDays: rel[3] === "før" ? -n : n, at: time ?? (type === "check_in" ? "12:00" : "11:00") };
  } else if (/dagen før (innsjekk|ankomst)/.test(t)) trigger = { type: "check_in", offsetDays: -1, at: time ?? "18:00" };
  else if (/dagen før (utsjekk|avreise)/.test(t)) trigger = { type: "check_out", offsetDays: -1, at: time ?? "18:00" };
  else if (/dagen etter (utsjekk|avreise)/.test(t)) trigger = { type: "check_out", offsetDays: 1, at: time ?? "11:00" };
  else if (/(på |)innsjekk(s|)dag|ankomstdag|når (gjesten|de) (kommer|ankommer|sjekker inn)/.test(t)) trigger = { type: "check_in", offsetDays: 0, at: time };
  else if (/utsjekk|avreise|sjekker ut|drar/.test(t)) trigger = { type: "check_out", offsetDays: 0, at: time };
  else if (/avbestill|kansell/.test(t)) trigger = { type: "booking_cancelled" };
  else if (/forespørsel/.test(t)) trigger = { type: "inquiry_received" };
  else if (/(gjest|noen) (skriver|sender|spør)|melding (om|med|som)/.test(t)) trigger = { type: "message_received" };
  else if (/(vask|oppgave).*(ferdig|fullført)/.test(t)) trigger = { type: "task_completed" };

  const conditions: Condition[] = [];
  const channels = (["airbnb", "booking", "vrbo", "expedia", "direkte"] as const).filter((c) => new RegExp(`\\b${c}(\\.com)?\\b`).test(t));
  if (channels.length) conditions.push({ field: "channel", op: "in", value: channels.map((c) => (c === "direkte" ? "direct" : c)) });
  const nights = t.match(/(minst|over|mer enn)\s+(\d+)\s+net/);
  if (nights) conditions.push({ field: "nights", op: "gte", value: Number(nights[2]) + (nights[1] === "minst" ? 0 : 1) });
  if (/ikke betalt|restbeløp|utestående/.test(t)) conditions.push({ field: "balance_due", op: "gte", value: 1 });
  if (/ledig|ingen (sjekker|kommer) inn/.test(t)) conditions.push({ field: trigger.type === "check_in" ? "gap_before_days" : "gap_after_days", op: "gte", value: 1 });
  if (/(gjenkommende|stamgjest|vært her før)/.test(t)) conditions.push({ field: "returning_guest", op: "is_true" });
  if (trigger.type === "message_received") {
    const about = t.match(/(?:om|med|nevner)\s+«?([^»,.]+)»?/);
    if (about) conditions.push({ field: "message_contains", op: "contains", value: about[1].trim() });
  }

  const actions: Action[] = [];
  const wantsTask = /(oppgave|vask|rengjør|brøyt|sjekk|inspeksjon|fyll)/.test(t) && !/varsle|melding|send|sms|e-post|påminnelse/.test(t.split(/oppgave|vask/)[0] ?? "");
  if (/varsle|gi (meg )?beskjed|si fra/.test(t)) {
    actions.push({ type: "notify", to: "owner", via: /sms/.test(t) ? "sms" : "app", message: `${text.trim()} ({{property.name}}, {{guest.full_name}})` });
  } else if (wantsTask && !/send|melding|sms|e-post|påminnelse/.test(t)) {
    actions.push({
      type: "create_task",
      taskType: /vask|rengjør/.test(t) ? "cleaning" : /sjekk|inspeksjon/.test(t) ? "inspection" : "maintenance",
      title: `${text.trim().replace(/^lag (en )?oppgave (om å )?/i, "").slice(0, 80)} – {{property.name}}`,
      assignee: /vask|rengjør/.test(t) ? "property_cleaner" : null,
      dueRelativeTo: "trigger",
      dueOffsetHours: 2,
      priority: "normal",
    });
  } else {
    const topic = text
      .replace(/^(send|lag)\s+(en\s+)?/i, "")
      .replace(/^(sms|e-post|epost|mail|melding|påminnelse)\s+(med|om)\s+/i, "")
      .replace(/\s+(på|via|som)\s+(sms|e-post|epost|mail)\b/gi, "")
      .replace(/\s*(til gjesten|til gjester)\b/gi, "")
      .replace(/\s*((\d+|en|ett|én|to|tre|fire|fem|seks|sju|syv|åtte|ni|ti|fjorten)\s+(dag|dager|døgn|uke|uker)\s+(før|etter)|dagen (før|etter)|på)\s+(innsjekk|ankomst|utsjekk|avreise)(sdagen|sdag)?/gi, "")
      .replace(/\s*kl(okka|\.)?\s*\d{1,2}([:.]\d{2})?/gi, "")
      .replace(/[.!]+$/, "")
      .trim();
    actions.push({
      type: "send_message",
      medium: /sms/.test(t) ? "sms" : /e-post|epost|mail/.test(t) ? "email" : "channel",
      aiPersonalize: true,
      body: `${wording.greeting}\n\n${wording.placeholder(topic)}\n\n${wording.signoff}`,
    });
  }

  const name = text.trim().replace(/[.!]+$/, "");
  return {
    name: name.length > 60 ? `${name.slice(0, 57)}…` : name.charAt(0).toUpperCase() + name.slice(1),
    description: text.trim(),
    enabled: false,
    trigger,
    conditions,
    actions,
    propertyIds: null,
  };
}

/** Flatt skjema som er lett for modellen å fylle ut. */
export const AiDraftSchema = z.object({
  name: z.string().describe("Kort navn, maks 5 ord, på språket systemmeldingen ber om"),
  triggerType: z.enum(["booking_created", "booking_cancelled", "inquiry_received", "message_received", "task_completed", "check_in", "check_out"]),
  offsetDays: z.number().int().describe("Kun for check_in/check_out: negativ = dager før, positiv = dager etter, 0 = samme dag"),
  at: z.string().nullable().describe("Klokkeslett HH:MM for check_in/check_out, eller null for inn-/utsjekktid"),
  conditions: z
    .array(
      z.object({
        field: z.enum(["channel", "nights", "guests", "guest_language", "returning_guest", "total", "balance_due", "lead_time_days", "gap_after_days", "gap_before_days", "message_contains", "task_type"]),
        op: z.enum(["in", "not_in", "gte", "lte", "contains", "is_true", "is_false"]),
        value: z.string().describe("Tall som tekst, kommaseparert liste, eller tom streng for is_true/is_false. Kanaler: airbnb, booking, vrbo, expedia, google, direct"),
      }),
    )
    .describe("Bare betingelser brukeren faktisk ba om"),
  message: z
    .object({ body: z.string(), medium: z.enum(["channel", "email", "sms"]) })
    .nullable()
    .describe("Melding til gjesten med variabler som {{guest.first_name}}, eller null"),
  task: z
    .object({ title: z.string(), taskType: z.enum(["cleaning", "maintenance", "inspection", "restock", "other"]), assignToCleaner: z.boolean() })
    .nullable(),
  notify: z.object({ message: z.string(), via: z.enum(["app", "sms", "email"]) }).nullable().describe("Varsel til verten, eller null"),
});

export type AiDraft = z.infer<typeof AiDraftSchema>;

export function inputFromAiDraft(d: AiDraft, original: string): AutomationInput {
  const timeBased = d.triggerType === "check_in" || d.triggerType === "check_out";
  const actions: Action[] = [];
  if (d.message) actions.push({ type: "send_message", medium: d.message.medium, body: d.message.body, aiPersonalize: true });
  if (d.task)
    actions.push({
      type: "create_task",
      taskType: d.task.taskType,
      title: d.task.title,
      assignee: d.task.assignToCleaner ? "property_cleaner" : null,
      dueRelativeTo: "trigger",
      dueOffsetHours: 2,
    });
  if (d.notify) actions.push({ type: "notify", to: "owner", via: d.notify.via, message: d.notify.message });
  if (!actions.length) return draftFromText(original);
  const conditions: Condition[] = d.conditions.map((c) => {
    if (c.op === "is_true" || c.op === "is_false") return { field: c.field, op: c.op };
    if (c.op === "gte" || c.op === "lte") return { field: c.field, op: c.op, value: Number(c.value) || 0 };
    if (c.op === "contains") return { field: c.field, op: c.op, value: c.value };
    return { field: c.field, op: c.op, value: c.value.split(",").map((s) => s.trim()).filter(Boolean) };
  });
  return {
    name: d.name,
    description: original,
    enabled: false,
    trigger: timeBased ? { type: d.triggerType, offsetDays: d.offsetDays, at: d.at && /^\d{2}:\d{2}$/.test(d.at) ? d.at : null } : { type: d.triggerType },
    conditions,
    actions,
    propertyIds: null,
  };
}
