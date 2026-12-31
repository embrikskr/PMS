/**
 * AI-hjelp til koordinering med vaskere. Kunden velger nivå per del og per eiendom
 * (src/lib/autopilot/topics.ts, feltet `cleaning`):
 *
 *  - remind:    oppdraget er ikke startet. Forslag = utleier godkjenner, sender selv = e-post til vaskeren.
 *  - questions: spørsmål fra vaskeappen. Av = rett til utleier. Usikre svar går alltid til utleier.
 *  - delay:     utleier varsles når vasken ikke er ferdig i tide.
 *
 * Alt lagres i cleaning_messages, så utleier ser hva som er sendt og hva som venter.
 */
import { AiErasedMessageError, AiNotConfiguredError, AiQuotaError, AiRefusalError, isAiConfigured } from "@/lib/ai/client";
import type { AiCaller } from "@/lib/ai/auth";
import type { Property, Task } from "@/lib/app/types";
import { levelsFor, loadLevels } from "@/lib/autopilot/levels";
import { emailLayout, escapeHtml, sendEmail } from "@/lib/email";
import { aiLevelsText } from "@/i18n/messages/app/ai-levels";
import { reportError } from "@/lib/observability";
import * as source from "@/lib/ops/source";
import { isoDay, zonedTime } from "@/lib/ops/time";
import { appUrl } from "@/lib/payments/config";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { answerCleaner, translateForCleaner, type CleanerAnswer } from "./ai";
import { managerEmails, orgLocale, orgName, propertyPlace, taskNote } from "./extras";
import { st, type StaffLang } from "./i18n";
import { localDay, renderEmail } from "./notify";
import { StaffError, type StaffSession } from "./service";
import { getStaffStore, newId, type Cleaner, type CleaningMessage } from "./store";

export const MAX_QUESTIONS_PER_TASK = 15;
/** Etter dette klokkeslettet sendes ingen påminnelser, og dette er fristen når det ikke kommer nye gjester samme dag. */
const EVENING = "20:00";
const UNASSIGNED = "Ikke tildelt";

const placeName = (p: Pick<Property, "name" | "nickname">) => p.nickname || p.name;

async function aiCaller(orgId: string): Promise<AiCaller> {
  const { demoCaller, systemCaller } = await import("@/lib/ai/auth");
  if (!isSupabaseConfigured) return demoCaller("renhold");
  const { createAdminClient } = await import("@/lib/supabase/server");
  return systemCaller(createAdminClient() as unknown as Parameters<typeof systemCaller>[0], orgId);
}

/** AI som er av, tom kvote eller avslag er ikke feil: spørsmålet går da til utleier. */
function expectedAiError(err: unknown): boolean {
  return err instanceof AiNotConfiguredError || err instanceof AiQuotaError || err instanceof AiRefusalError || err instanceof AiErasedMessageError;
}

const blank = (orgId: string, m: Pick<CleaningMessage, "kind" | "status" | "body"> & Partial<CleaningMessage>): CleaningMessage => ({
  id: newId(),
  organizationId: orgId,
  taskId: null,
  propertyId: null,
  cleanerId: null,
  cleanerName: "",
  language: "nb",
  bodyHost: null,
  suggestion: null,
  suggestionHost: null,
  reply: null,
  replyBy: null,
  note: null,
  dedupeKey: null,
  createdAt: new Date().toISOString(),
  handledAt: null,
  ...m,
});

// ---------------------------------------------------------------------------
// Spørsmål fra vaskeren
// ---------------------------------------------------------------------------

/** Skal AI-svaret sendes, foreslås eller forkastes? Ren regel, testet. */
export function decideCleanerAnswer(level: "off" | "draft" | "auto", a: Pick<CleanerAnswer, "kind" | "needsHost" | "confidence" | "answer">): "send" | "suggest" | "host" {
  if (level === "off" || !a.answer.trim()) return "host";
  if (level === "auto" && a.kind === "question" && !a.needsHost && a.confidence === "high") return "send";
  return "suggest";
}

async function questionFacts(orgId: string, t: Task) {
  const [p, place, setup, note] = await Promise.all([
    source.getProperty(orgId, t.propertyId),
    propertyPlace(orgId, t.propertyId),
    getStaffStore().listPropertyCleaning(orgId).then((l) => l.find((x) => x.propertyId === t.propertyId) ?? null),
    taskNote(orgId, t.id),
  ]);
  if (!p) return null;
  const next = (await source.listBookings(orgId, { propertyId: p.id }))
    .filter((b) => b.status !== "avbestilt" && (b.kind ?? "reservation") === "reservation" && b.id !== t.bookingId && isoDay(b.checkIn) >= isoDay(t.due))
    .sort((a, b) => +a.checkIn - +b.checkIn)[0];
  return {
    property: {
      navn: placeName(p),
      adresse: place.address ?? p.city,
      soverom: p.bedrooms,
      senger: p.beds,
      bad: p.bathrooms,
      fasiliteter: p.amenities,
      adkomst: p.accessInstructions ?? null,
      husregler: p.houseRules ?? null,
      utsjekkGjest: p.checkOutTime,
      innsjekkGjest: p.checkInTime,
      notatFraUtleier: setup?.cleanerNote || null,
    },
    task: {
      type: t.type,
      dato: isoDay(t.due),
      sjekkliste: t.checklist.map((c) => ({ punkt: c.label, ferdig: c.done })),
      notat: note,
      dørkodeVisesIOppdraget: Boolean(setup?.doorCode.trim()),
      nesteGjester: next ? { dato: isoDay(next.checkIn), klokkeslett: p.checkInTime, antall: next.adults + next.children, barn: next.children, netter: next.nights } : null,
    },
    name: placeName(p),
  };
}

/**
 * Vaskeren spør om noe. Spørsmålet lagres først, så det aldri går tapt om AI-en feiler.
 * `t` må allerede være sjekket som vaskerens egen oppgave.
 */
export async function askQuestion(s: StaffSession, t: Task, raw: unknown): Promise<CleaningMessage> {
  const text = String(raw ?? "").trim().slice(0, 1000);
  if (!text) throw new StaffError("Skriv et spørsmål", 400, "errAskEmpty");
  const store = getStaffStore();
  const earlier = (await store.listMessages(s.orgId, { taskId: t.id })).filter((m) => m.kind === "question" && m.cleanerId === s.cleanerId);
  if (earlier.length >= MAX_QUESTIONS_PER_TASK) throw new StaffError("For mange spørsmål på samme oppgave", 429, "errTooMany");
  let msg = blank(s.orgId, { kind: "question", status: "waiting", body: text, taskId: t.id, propertyId: t.propertyId || null, cleanerId: s.cleanerId, cleanerName: s.name, language: s.lang });
  await store.addMessage(msg);

  let where = "";
  try {
    const level = levelsFor(await loadLevels(s.orgId), t.propertyId).cleaning.questions;
    const facts = await questionFacts(s.orgId, t);
    where = facts?.name ?? "";
    if (level !== "off" && facts && isAiConfigured()) {
      const a = await answerCleaner({
        caller: await aiCaller(s.orgId),
        message: text,
        property: facts.property,
        task: facts.task,
        earlier: earlier.slice(0, 5).reverse().map((m) => ({ spørsmål: m.body, svar: m.reply })),
        cleanerLang: s.lang,
        hostLang: await orgLocale(s.orgId),
      });
      const verdict = decideCleanerAnswer(level, a);
      const patch: Partial<CleaningMessage> =
        verdict === "send"
          ? { status: "answered", reply: a.answer, replyBy: "ai", bodyHost: a.questionForHost, suggestionHost: a.answerForHost, handledAt: new Date().toISOString() }
          : verdict === "suggest"
            ? { status: "suggested", suggestion: a.answer, suggestionHost: a.answerForHost, bodyHost: a.questionForHost }
            : { bodyHost: a.questionForHost };
      // Har utleier rukket å svare i mellomtiden, gjelder det svaret.
      msg = (await store.updateMessage(s.orgId, msg.id, ["waiting"], patch)) ?? (await store.getMessage(s.orgId, msg.id)) ?? msg;
    }
  } catch (err) {
    if (!expectedAiError(err)) await reportError(err, { area: "ai", step: "cleaner_answer" });
  }
  if (msg.status !== "answered") await alertHost(s.orgId, "question", { name: s.name, where, text: msg.bodyHost ?? msg.body });
  return msg;
}

async function alertHost(orgId: string, kind: "question" | "delay", v: { name: string; where: string; text: string }) {
  try {
    const to = await managerEmails(orgId);
    if (to.length === 0) return;
    const m = aiLevelsText[await orgLocale(orgId)].email;
    const subject = kind === "question" ? m.questionSubject(v.where) : m.delaySubject(v.where);
    const intro = kind === "question" ? m.questionIntro(v.name, v.where) : v.text;
    const url = `${appUrl()}/app/oppgaver?vis=meldinger`;
    const body = kind === "question" ? v.text : "";
    const res = await sendEmail({
      to,
      subject,
      text: [intro, body, `${m.open}: ${url}`].filter(Boolean).join("\n\n"),
      html: emailLayout(`<p>${escapeHtml(intro)}</p>${body ? `<p>${escapeHtml(body)}</p>` : ""}<p><a href="${url}">${escapeHtml(m.open)}</a></p>`, { title: subject }),
      tag: "cleaner-issue",
    });
    if (!res.ok) throw new Error(res.error ?? "Kunne ikke varsle utleier");
  } catch (err) {
    // Meldingen ligger uansett i dashbordet.
    await reportError(err, { area: "email", tag: "cleaner-issue" });
  }
}

/** Det vaskeren ser på oppdraget: egne spørsmål og svarene. Forslag som ikke er godkjent vises aldri. */
export function questionsForCleaner(messages: CleaningMessage[], cleanerId: string) {
  return messages
    .filter((m) => m.kind === "question" && m.cleanerId === cleanerId)
    .reverse()
    .map((m) => ({ id: m.id, text: m.body, reply: m.reply, byAi: m.replyBy === "ai", closed: m.status === "dismissed" }));
}

// ---------------------------------------------------------------------------
// Utleierens side
// ---------------------------------------------------------------------------

export interface HostCleaningMessage {
  id: string;
  kind: CleaningMessage["kind"];
  status: CleaningMessage["status"];
  cleanerName: string;
  cleanerPhone: string;
  propertyName: string;
  taskId: string | null;
  /** På utleierens språk når AI har oversatt, ellers slik vaskeren skrev det. */
  text: string;
  original: string | null;
  suggestion: string | null;
  suggestionHost: string | null;
  reply: string | null;
  replyHost: string | null;
  replyBy: "ai" | "host" | null;
  noEmail: boolean;
  createdAt: string;
}

export async function listCleaningMessages(orgId: string): Promise<HostCleaningMessage[]> {
  const store = getStaffStore();
  const [messages, cleaners, properties] = await Promise.all([store.listMessages(orgId, { limit: 100 }), store.listCleaners(orgId), source.listProperties(orgId)]);
  return messages.map((m) => {
    const p = properties.find((x) => x.id === m.propertyId);
    const text = m.bodyHost || m.body;
    return {
      id: m.id,
      kind: m.kind,
      status: m.status,
      cleanerName: m.cleanerName,
      cleanerPhone: cleaners.find((c) => c.id === m.cleanerId)?.phone ?? "",
      propertyName: p ? placeName(p) : "",
      taskId: m.taskId,
      text,
      original: text === m.body ? null : m.body,
      suggestion: m.suggestion,
      suggestionHost: m.suggestionHost && m.suggestionHost !== m.suggestion ? m.suggestionHost : null,
      reply: m.reply,
      replyHost: m.replyBy === "ai" && m.suggestionHost !== m.reply ? m.suggestionHost : null,
      replyBy: m.replyBy,
      noEmail: m.note === "no_email",
      createdAt: m.createdAt,
    };
  });
}

/** Utleier svarer på et spørsmål: med egen tekst, eller AI-forslaget når `text` mangler. */
export async function answerQuestion(orgId: string, id: string, text?: string) {
  const store = getStaffStore();
  const m = await store.getMessage(orgId, id);
  if (!m || m.kind !== "question") throw new StaffError("Fant ikke spørsmålet", 404);
  const own = text?.trim().slice(0, 2000);
  let reply = own || m.suggestion;
  if (!reply) throw new StaffError("Skriv et svar");
  if (own && isAiConfigured() && m.language !== (await orgLocale(orgId))) {
    try {
      reply = await translateForCleaner(await aiCaller(orgId), own, m.language);
    } catch (err) {
      // Uoversatt svar er bedre enn ingen svar.
      if (!expectedAiError(err)) await reportError(err, { area: "ai", step: "cleaner_translate" });
    }
  }
  const saved = await store.updateMessage(orgId, id, ["waiting", "suggested"], { status: "answered", reply, replyBy: "host", handledAt: new Date().toISOString() });
  if (!saved) throw new StaffError("Spørsmålet er allerede besvart", 409);
  const cleaner = m.cleanerId ? await store.getCleaner(orgId, m.cleanerId) : null;
  if (cleaner?.active && cleaner.notify && cleaner.email) {
    const p = m.propertyId ? await source.getProperty(orgId, m.propertyId) : null;
    const subject = st(cleaner.language, "mailAnswerSubject", { property: p ? placeName(p) : "" });
    const res = await sendEmail({ to: cleaner.email, subject, ...renderEmail(cleaner, await orgName(orgId), subject, m.body, [{ line: reply }]), tag: "cleaner-notify" });
    // Svaret står i vaskeappen uansett.
    if (!res.ok) await reportError(new Error(res.error ?? "Kunne ikke sende svar til vasker"), { area: "email", tag: "cleaner-notify" });
  }
  return { ok: true };
}

export async function dismissCleaningMessage(orgId: string, id: string) {
  const m = await getStaffStore().updateMessage(orgId, id, ["waiting", "suggested", "sent"], { status: "dismissed", handledAt: new Date().toISOString() });
  if (!m) throw new StaffError("Meldingen er allerede behandlet", 409);
  return { ok: true };
}

/** Utleier godkjenner en foreslått påminnelse. */
export async function approveReminder(orgId: string, id: string) {
  const store = getStaffStore();
  const found = await store.getMessage(orgId, id);
  const m = found?.kind === "reminder" ? await store.updateMessage(orgId, id, ["suggested"], { status: "sent", handledAt: new Date().toISOString() }) : null;
  if (!m) throw new StaffError("Påminnelsen er allerede behandlet", 409);
  const cleaner = m.cleanerId ? await store.getCleaner(orgId, m.cleanerId) : null;
  const error = !cleaner || !cleaner.active || !cleaner.email ? "Vaskeren har ingen e-postadresse" : await sendReminder(orgId, cleaner, m);
  if (error) {
    await store.updateMessage(orgId, id, ["sent"], { status: "suggested", handledAt: null });
    throw new StaffError(error, 502);
  }
  return { ok: true };
}

/** Sender påminnelsen. Returnerer feilteksten, eller null når den er sendt. */
async function sendReminder(orgId: string, c: Cleaner, m: CleaningMessage): Promise<string | null> {
  const p = m.propertyId ? await source.getProperty(orgId, m.propertyId) : null;
  const subject = st(c.language, "mailRemindSubject", { property: p ? placeName(p) : "" });
  const res = await sendEmail({ to: c.email, subject, ...renderEmail(c, await orgName(orgId), subject, m.body, []), tag: "cleaner-notify" });
  return res.ok ? null : `Kunne ikke sende e-post: ${res.error ?? "ukjent feil"}`;
}

// ---------------------------------------------------------------------------
// Cron: påminnelser og forsinkelser
// ---------------------------------------------------------------------------

export interface FollowupResult {
  reminded: number;
  suggested: number;
  delays: number;
  failed: number;
}

const minutes = (n: number) => n * 60_000;

/** Når skal vasken på denne dagen påminnes og varsles? Ren regel, testet. */
export function followupTimes(opts: { day: string; checkOutTime: string; checkInTime: string; tz: string; arrivalToday: boolean; remindAfterMinutes: number; delayBeforeMinutes: number }) {
  const evening = zonedTime(opts.day, EVENING, opts.tz);
  const arrival = zonedTime(opts.day, opts.checkInTime, opts.tz);
  return {
    remindFrom: new Date(zonedTime(opts.day, opts.checkOutTime, opts.tz).getTime() + minutes(opts.remindAfterMinutes)),
    remindUntil: evening,
    delayFrom: opts.arrivalToday ? new Date(arrival.getTime() - minutes(opts.delayBeforeMinutes)) : evening,
  };
}

/** Går gjennom dagens vaskeoppdrag. Trygg å kjøre ofte: én påminnelse og ett varsel per oppdrag per dag. */
export async function runCleaningFollowup(orgId: string, now = new Date()): Promise<FollowupResult> {
  const out: FollowupResult = { reminded: 0, suggested: 0, delays: 0, failed: 0 };
  const levels = await loadLevels(orgId);
  if (![levels.org, ...Object.values(levels.properties)].some((l) => l.cleaning.remind !== "off" || l.cleaning.delay !== "off")) return out;
  const store = getStaffStore();
  const [tasks, properties, cleaners, reports, bookings] = await Promise.all([source.listTasks(orgId), source.listProperties(orgId), store.listCleaners(orgId), store.listReports(orgId), source.listBookings(orgId)]);
  const locale = await orgLocale(orgId);

  for (const t of tasks) {
    if (t.type !== "Vask" || t.status === "done") continue;
    const p = properties.find((x) => x.id === t.propertyId);
    const day = isoDay(t.due);
    if (!p || day !== localDay(now, p.timezone)) continue;
    const { cleaning } = levelsFor(levels, p.id);
    const arrivalToday = bookings.some((b) => b.propertyId === p.id && b.status !== "avbestilt" && (b.kind ?? "reservation") === "reservation" && b.id !== t.bookingId && isoDay(b.checkIn) === day);
    const at = followupTimes({ day, checkOutTime: p.checkOutTime, checkInTime: p.checkInTime, tz: p.timezone, arrivalToday, remindAfterMinutes: cleaning.remindAfterMinutes, delayBeforeMinutes: cleaning.delayBeforeMinutes });
    const cleaner = cleaners.find((c) => c.active && c.name === t.assignee) ?? null;
    const started = t.status === "doing" || Boolean(reports.find((r) => r.taskId === t.id)?.startedAt);
    const base = { taskId: t.id, propertyId: p.id, cleanerId: cleaner?.id ?? null, cleanerName: t.assignee === UNASSIGNED ? "" : t.assignee, createdAt: now.toISOString() };

    if (cleaning.remind !== "off" && cleaner && !started && now >= at.remindFrom && now < at.remindUntil) {
      const vars = { property: placeName(p), time: p.checkInTime };
      const key = arrivalToday ? "remindArrival" : "remindBody";
      const canMail = Boolean(cleaner.notify && cleaner.email);
      const send = cleaning.remind === "auto" && canMail;
      const m = blank(orgId, {
        ...base,
        kind: "reminder",
        status: send ? "sent" : canMail ? "suggested" : "waiting",
        body: st(cleaner.language, key, vars),
        bodyHost: st(locale as StaffLang, key, vars),
        language: cleaner.language,
        note: canMail ? null : "no_email",
        dedupeKey: `remind:${t.id}:${day}`,
        handledAt: send ? now.toISOString() : null,
      });
      // Lagres før sending, så to kjøringer samtidig ikke sender to ganger.
      if (await store.addMessage(m)) {
        if (!send) out.suggested++;
        else {
          const error = await sendReminder(orgId, cleaner, m);
          if (!error) out.reminded++;
          else {
            out.failed++;
            await store.deleteMessage(orgId, m.id); // prøves igjen ved neste kjøring
            await reportError(new Error(error), { area: "email", tag: "cleaner-notify" });
          }
        }
      }
    }

    if (cleaning.delay === "auto" && now >= at.delayFrom) {
      const text = aiLevelsText[locale].delayText({ where: placeName(p), name: base.cleanerName || null, started, arrival: arrivalToday ? p.checkInTime : null });
      if (await store.addMessage(blank(orgId, { ...base, kind: "delay", status: "waiting", body: text, dedupeKey: `delay:${t.id}:${day}` }))) {
        out.delays++;
        await alertHost(orgId, "delay", { name: base.cleanerName, where: placeName(p), text });
      }
    }
  }
  return out;
}
