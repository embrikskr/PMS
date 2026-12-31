/**
 * E-postvarsler til vaskere (tag "cleaner-notify").
 *
 *  - Straks (ved neste kjøring, hvert 15. minutt eller rett etter en endring i dashbordet):
 *    ny tildeling, flyttet dato eller avlyst oppgave som gjelder de neste 48 timene.
 *  - Daglig oppsummering kvelden før med morgendagens oppgaver.
 *
 * Ikke spam: alle endringer for én vasker samles i én e-post per kjøring, og varslingsloggen
 * (cleaner_notifications) husker hva vaskeren sist fikk vite om hver oppgave. Samme oppgave og
 * versjon sendes derfor aldri to ganger, uansett hvor ofte cron kjører.
 * Push-varsler er ikke bygget (mulig senere).
 */
import { emailLayout, escapeHtml, sendEmail } from "@/lib/email";
import { reportError } from "@/lib/observability";
import * as source from "@/lib/ops/source";
import { isoDay } from "@/lib/ops/time";
import { appUrl } from "@/lib/payments/config";
import { orgName } from "./extras";
import { st, STAFF_LOCALE, taskTitle, type StaffLang } from "./i18n";
import { getStaffStore, type Cleaner, type NotificationRow } from "./store";

const TZ = "Europe/Oslo";
/** Klokketime (norsk tid) da oppsummeringen for i morgen sendes. */
export const DIGEST_HOUR = 18;
const UNASSIGNED = "Ikke tildelt";

/** Kalenderdag (YYYY-MM-DD) i norsk tid. */
export function localDay(d: Date, tz = TZ): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function localHour(d: Date, tz = TZ): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(d));
}

export function addDaysIso(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function prettyDay(lang: StaffLang, day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Intl.DateTimeFormat(STAFF_LOCALE[lang], { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(Date.UTC(y, m - 1, d)));
}

export interface CleanerEvent {
  kind: "new" | "changed" | "cancelled";
  taskId: string;
  title: string;
  type: string;
  property: string;
  day: string;
  /** Forrige dato ved flytting. */
  was?: string;
  /** Utsjekk-tid på eiendommen (vask kan starte da). */
  from?: string;
}

export function renderEmail(c: Cleaner, org: string, subject: string, intro: string | null, items: { label?: string; line: string; sub?: string }[]) {
  const lang = c.language;
  const url = `${appUrl()}/renhold`;
  const hello = st(lang, "mailHello", { name: c.name.split(" ")[0] });
  const text = [
    hello,
    "",
    ...(intro ? [intro, ""] : []),
    ...items.map((i) => `- ${i.label ? `${i.label}: ` : ""}${i.line}${i.sub ? ` (${i.sub})` : ""}`),
    "",
    `${st(lang, "mailOpen")}: ${url}`,
    "",
    st(lang, "mailFooter", { org }),
  ].join("\n");
  const html = emailLayout(
    `<p>${escapeHtml(hello)}</p>${intro ? `<p>${escapeHtml(intro)}</p>` : ""}${items.length ? `<ul style="padding-left:18px;margin:12px 0">${items
      .map((i) => `<li style="margin:6px 0">${i.label ? `<strong>${escapeHtml(i.label)}:</strong> ` : ""}${escapeHtml(i.line)}${i.sub ? ` <span style="color:#6b7775">(${escapeHtml(i.sub)})</span>` : ""}</li>`)
      .join("")}</ul>` : ""}<p><a href="${url}" style="display:inline-block;background:#1d3f6e;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px">${escapeHtml(st(lang, "mailOpen"))}</a></p>`,
    { title: subject, footer: st(lang, "mailFooter", { org }) },
  );
  return { text, html };
}

const eventLine = (lang: StaffLang, e: CleanerEvent) => `${taskTitle(lang, e.title, e.type)}, ${e.property}, ${prettyDay(lang, e.day)}${e.from && e.kind !== "cancelled" ? `, ${st(lang, "from", { time: e.from })}` : ""}`;

export interface NotifyResult {
  emails: number;
  events: number;
  failed: number;
}

/**
 * Gir oppgaver uten vasker til eiendommens faste vasker (automatisk opprettede vaskeoppgaver).
 * Databasen gjør dette selv når oppgaven lages; dette fanger opp eldre oppgaver og demomodus.
 */
export async function ensureAssignments(orgId: string): Promise<number> {
  const store = getStaffStore();
  const [setup, cleaners, tasks] = await Promise.all([store.listPropertyCleaning(orgId), store.listCleaners(orgId), source.listTasks(orgId)]);
  let n = 0;
  for (const t of tasks) {
    if (t.type !== "Vask" || t.status !== "todo" || !t.autoCreated || (t.assignee && t.assignee !== UNASSIGNED)) continue;
    const cleaner = cleaners.find((c) => c.active && c.id === setup.find((x) => x.propertyId === t.propertyId)?.cleanerId);
    if (!cleaner) continue;
    await source.updateTask(orgId, t.id, { assignee: cleaner.name });
    n++;
  }
  return n;
}

/** Varsler om nye, flyttede og avlyste oppgaver de neste 48 timene. Trygg å kjøre så ofte man vil. */
export async function notifyCleaners(orgId: string, now = new Date()): Promise<NotifyResult> {
  const store = getStaffStore();
  const result: NotifyResult = { emails: 0, events: 0, failed: 0 };
  const cleaners = (await store.listCleaners(orgId)).filter((c) => c.active);
  if (cleaners.length === 0) return result;
  const [tasks, properties, ledger, org] = await Promise.all([source.listTasks(orgId), source.listProperties(orgId), store.listNotifications(orgId), orgName(orgId)]);
  const today = localDay(now);
  const soon = addDaysIso(today, 2);
  const within = (day: string | null | undefined) => Boolean(day && day >= today && day <= soon);

  for (const c of cleaners) {
    const mine = new Map(ledger.filter((n) => n.cleanerId === c.id && n.key.startsWith("task:")).map((n) => [n.key, n]));
    const events: CleanerEvent[] = [];
    const writes: NotificationRow[] = [];
    const assigned = tasks.filter((t) => t.assignee === c.name);

    for (const t of assigned) {
      if (t.status === "done") continue;
      const day = isoDay(t.due);
      if (day < today) continue;
      const key = `task:${t.id}`;
      const prev = mine.get(key);
      const p = properties.find((x) => x.id === t.propertyId);
      const snapshot = { title: t.title, property: p ? p.nickname || p.name : "", type: t.type };
      const base = { organizationId: orgId, cleanerId: c.id, key, version: day, dueOn: day, snapshot };
      const ev = { taskId: t.id, title: t.title, type: t.type, property: snapshot.property, day, from: t.type === "Vask" ? p?.checkOutTime : undefined };
      if (!prev || prev.kind === "cancelled") {
        if (within(day)) {
          events.push({ kind: "new", ...ev });
          writes.push({ ...base, kind: "new", sentAt: now.toISOString() });
        } else writes.push({ ...base, kind: "seen", sentAt: null });
      } else if (prev.version !== day) {
        if (within(day) || within(prev.version)) {
          events.push({ kind: "changed", ...ev, was: prev.version });
          writes.push({ ...base, kind: "changed", sentAt: now.toISOString() });
        } else writes.push({ ...base, kind: "seen", sentAt: null });
      }
    }

    // Oppgaver vaskeren kjente til som er borte: avlyst, slettet eller gitt til en annen.
    for (const [key, prev] of mine) {
      if (prev.kind === "cancelled" || !prev.dueOn || prev.dueOn < today) continue;
      const id = key.slice(5);
      if (assigned.some((t) => t.id === id)) continue;
      const row: NotificationRow = { ...prev, kind: "cancelled", sentAt: within(prev.dueOn) ? now.toISOString() : null };
      if (within(prev.dueOn)) events.push({ kind: "cancelled", taskId: id, title: prev.snapshot.title ?? "", type: prev.snapshot.type ?? "Vask", property: prev.snapshot.property ?? "", day: prev.dueOn });
      writes.push(row);
    }

    if (writes.length === 0) continue;
    // Loggen skrives før sending, så en kjøring som overlapper ikke sender det samme på nytt.
    for (const w of writes) await store.saveNotification(w);
    if (events.length === 0 || !c.notify || !c.email) continue;

    const lang = c.language;
    const label = { new: st(lang, "mailNew"), changed: st(lang, "mailChanged"), cancelled: st(lang, "mailCancelled") };
    const first = events[0];
    const subject =
      events.length === 1
        ? st(lang, first.kind === "new" ? "mailNewSubject" : first.kind === "changed" ? "mailChangedSubject" : "mailCancelledSubject", { property: first.property, date: prettyDay(lang, first.day) })
        : st(lang, "mailSeveralSubject", { n: events.length });
    const { text, html } = renderEmail(
      c,
      org,
      subject,
      null,
      events.map((e) => ({ label: label[e.kind], line: eventLine(lang, e), sub: e.was ? st(lang, "mailWas", { date: prettyDay(lang, e.was) }) : undefined })),
    );
    const res = await sendEmail({ to: c.email, subject, text, html, tag: "cleaner-notify" });
    if (res.ok) {
      result.emails++;
      result.events += events.length;
    } else {
      // Sendingen feilet: rull loggen tilbake så neste kjøring prøver igjen.
      result.failed++;
      for (const w of writes) {
        const prev = mine.get(w.key);
        if (prev) await store.saveNotification(prev);
        else await store.deleteNotification(orgId, c.id, w.key);
      }
      await reportError(new Error(res.error ?? "Kunne ikke sende varsel til vasker"), { area: "email", tag: "cleaner-notify" });
    }
  }
  return result;
}

/** Kveldsoppsummering: morgendagens oppgaver, én e-post per vasker per dag. Sendes fra kl. 18 norsk tid. */
export async function sendDailyDigests(orgId: string, now = new Date(), opts: { force?: boolean } = {}): Promise<NotifyResult> {
  const result: NotifyResult = { emails: 0, events: 0, failed: 0 };
  if (!opts.force && localHour(now) < DIGEST_HOUR) return result;
  const store = getStaffStore();
  const cleaners = (await store.listCleaners(orgId)).filter((c) => c.active && c.notify && c.email);
  if (cleaners.length === 0) return result;
  const [tasks, properties, ledger, org] = await Promise.all([source.listTasks(orgId), source.listProperties(orgId), store.listNotifications(orgId), orgName(orgId)]);
  const tomorrow = addDaysIso(localDay(now), 1);
  const key = `digest:${tomorrow}`;
  for (const c of cleaners) {
    if (ledger.some((n) => n.cleanerId === c.id && n.key === key)) continue;
    const mine = tasks.filter((t) => t.assignee === c.name && t.status !== "done" && isoDay(t.due) === tomorrow);
    if (mine.length === 0) continue;
    const lang = c.language;
    const row: NotificationRow = { organizationId: orgId, cleanerId: c.id, key, kind: "digest", version: String(mine.length), dueOn: tomorrow, snapshot: {}, sentAt: now.toISOString() };
    await store.saveNotification(row);
    const subject = st(lang, "mailDigestSubject", { n: mine.length });
    const { text, html } = renderEmail(
      c,
      org,
      subject,
      st(lang, "mailDigestIntro", { date: prettyDay(lang, tomorrow) }),
      mine.map((t) => {
        const p = properties.find((x) => x.id === t.propertyId);
        const from = t.type === "Vask" && p ? `, ${st(lang, "from", { time: p.checkOutTime })}` : "";
        return { line: `${taskTitle(lang, t.title, t.type)}, ${p ? p.nickname || p.name : ""}${from}`, sub: t.priority === "høy" ? st(lang, "urgent") : undefined };
      }),
    );
    const res = await sendEmail({ to: c.email, subject, text, html, tag: "cleaner-notify" });
    if (res.ok) {
      result.emails++;
      result.events += mine.length;
    } else {
      result.failed++;
      await store.deleteNotification(orgId, c.id, key);
      await reportError(new Error(res.error ?? "Kunne ikke sende oppsummering til vasker"), { area: "email", tag: "cleaner-notify" });
    }
  }
  return result;
}

/** Alt cron gjør for vaskere i én organisasjon. */
export async function runCleanerCron(orgId: string, now = new Date()) {
  const assigned = await ensureAssignments(orgId);
  const changes = await notifyCleaners(orgId, now);
  const digest = await sendDailyDigests(orgId, now);
  // Påminnelser og forsinkelser, på nivået kunden har valgt (importeres her for å unngå sirkel).
  const { runCleaningFollowup } = await import("./coordination");
  const followup = await runCleaningFollowup(orgId, now);
  return { assigned, changes, digest, followup };
}
