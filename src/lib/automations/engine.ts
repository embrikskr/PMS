/**
 * Automasjonsmotoren. Ren logikk uten I/O: planlegger hva som skal kjøres og
 * utfører handlingene via en AutomationSink (demo i minnet eller Supabase).
 *
 * Kjøremodell: en cron kaller runDue() hvert 5.–15. minutt. Alle triggere,
 * også «ny booking», fanges opp ved å se på hva som har skjedd siden sist,
 * og dedupeKey hindrer at samme hendelse kjøres to ganger. Da trenger ikke
 * kanalsynk, innboks eller direktebooking å kalle motoren selv.
 */
import { checkConditions } from "./conditions";
import { timeTriggerDueAt } from "./schedule";
import { DYNAMIC_VARIABLES, renderTemplate, usedVariables } from "./variables";
import type {
  Action,
  ActionResult,
  AutoBooking,
  AutoGuest,
  AutomationContext,
  Automation,
  AutomationRun,
  AutoProperty,
  CreateTaskAction,
  PlannedRun,
  TaskKind,
} from "./types";

/** Hvor gamle hendelser en kjøring tar igjen (om cron har stått stille). */
export const DEFAULT_LOOKBACK_MS = 24 * 60 * 60 * 1000;

const ACTIVE = new Set(["confirmed", "checked_in", "checked_out"]);

function propertyAllowed(a: Automation, propertyId?: string | null) {
  if (!a.propertyIds || a.propertyIds.length === 0) return true;
  return !!propertyId && a.propertyIds.includes(propertyId);
}

function lookup(ctx: AutomationContext) {
  const guests = new Map(ctx.guests.map((g) => [g.id, g]));
  const props = new Map(ctx.properties.map((p) => [p.id, p]));
  const bookings = new Map(ctx.bookings.map((b) => [b.id, b]));
  return {
    guest: (id?: string | null) => (id ? guests.get(id) : undefined),
    property: (id?: string | null) => (id ? props.get(id) : undefined),
    booking: (id?: string | null) => (id ? bookings.get(id) : undefined),
  };
}

/** Alle kandidater for én automasjon, uansett tidspunkt (filtreres etterpå). */
export function candidates(a: Automation, ctx: AutomationContext): PlannedRun[] {
  const L = lookup(ctx);
  const t = a.trigger;
  const delay = (t.delayMinutes ?? 0) * 60_000;
  const out: PlannedRun[] = [];
  const withBooking = (b: AutoBooking, dueAt: Date, key: string): PlannedRun => ({
    automation: a,
    booking: b,
    guest: L.guest(b.guestId),
    property: L.property(b.propertyId),
    dueAt,
    dedupeKey: key,
  });

  switch (t.type) {
    case "check_in":
    case "check_out":
      for (const b of ctx.bookings) {
        if (!ACTIVE.has(b.status) || !propertyAllowed(a, b.propertyId)) continue;
        const dueAt = timeTriggerDueAt(t, b, L.property(b.propertyId));
        const anchor = t.type === "check_in" ? b.checkIn : b.checkOut;
        out.push(withBooking(b, dueAt, `${a.id}:${b.id}:${t.type}:${t.offsetDays ?? 0}:${anchor}`));
      }
      break;
    case "booking_created":
      for (const b of ctx.bookings) {
        if (!ACTIVE.has(b.status) || !propertyAllowed(a, b.propertyId)) continue;
        out.push(withBooking(b, new Date(new Date(b.bookedAt).getTime() + delay), `${a.id}:${b.id}:created`));
      }
      break;
    case "inquiry_received":
      for (const b of ctx.bookings) {
        if ((b.status !== "inquiry" && b.status !== "pending") || !propertyAllowed(a, b.propertyId)) continue;
        out.push(withBooking(b, new Date(new Date(b.bookedAt).getTime() + delay), `${a.id}:${b.id}:inquiry`));
      }
      break;
    case "booking_cancelled":
      for (const b of ctx.bookings) {
        if (b.status !== "cancelled" || !b.cancelledAt || !propertyAllowed(a, b.propertyId)) continue;
        out.push(withBooking(b, new Date(new Date(b.cancelledAt).getTime() + delay), `${a.id}:${b.id}:cancelled`));
      }
      break;
    case "message_received":
      for (const m of ctx.messages) {
        const b = L.booking(m.bookingId);
        if (!propertyAllowed(a, b?.propertyId)) continue;
        out.push({
          automation: a,
          booking: b,
          guest: L.guest(b?.guestId),
          property: L.property(b?.propertyId),
          message: m,
          dueAt: new Date(new Date(m.receivedAt).getTime() + delay),
          dedupeKey: `${a.id}:msg:${m.id}`,
        });
      }
      break;
    case "task_completed":
      for (const task of ctx.completedTasks) {
        const b = L.booking(task.bookingId);
        if (!propertyAllowed(a, task.propertyId ?? b?.propertyId)) continue;
        out.push({
          automation: a,
          booking: b,
          guest: L.guest(b?.guestId),
          property: L.property(task.propertyId ?? b?.propertyId),
          task,
          dueAt: new Date(new Date(task.completedAt).getTime() + delay),
          dedupeKey: `${a.id}:task:${task.id}`,
        });
      }
      break;
  }
  return out;
}

export interface PlanOptions {
  now: Date;
  /** Nøkler som allerede er kjørt (fra automation_runs). */
  done?: Set<string>;
  lookbackMs?: number;
}

export interface Plan {
  due: PlannedRun[];
  /** Forfalt, men betingelsene var ikke oppfylt. */
  skipped: { run: PlannedRun; reason: string }[];
}

/** Hva som skal kjøres nå. */
export function planDue(automations: Automation[], ctx: AutomationContext, opts: PlanOptions): Plan {
  const now = opts.now.getTime();
  const lookback = opts.lookbackMs ?? DEFAULT_LOOKBACK_MS;
  const plan: Plan = { due: [], skipped: [] };
  for (const a of automations) {
    if (!a.enabled) continue;
    const from = Math.max(now - lookback, new Date(a.activeSince).getTime());
    for (const run of candidates(a, ctx)) {
      const t = run.dueAt.getTime();
      if (t > now || t < from) continue;
      if (opts.done?.has(run.dedupeKey)) continue;
      const check = checkConditions(a.conditions, run, ctx);
      if (check.ok) plan.due.push(run);
      else plan.skipped.push({ run, reason: `Betingelse ikke oppfylt: ${check.failed}` });
    }
  }
  plan.due.sort((x, y) => x.dueAt.getTime() - y.dueAt.getTime());
  return plan;
}

/** Kommende kjøringer de neste dagene (for «Kommende»-listen og forhåndsvisning). */
export function planUpcoming(
  automations: Automation[],
  ctx: AutomationContext,
  opts: { now: Date; days: number; includeDisabled?: boolean },
): PlannedRun[] {
  const now = opts.now.getTime();
  const until = now + opts.days * 86_400_000;
  const out: PlannedRun[] = [];
  for (const a of automations) {
    if (!a.enabled && !opts.includeDisabled) continue;
    for (const run of candidates(a, ctx)) {
      const t = run.dueAt.getTime();
      if (t <= now || t > until) continue;
      if (checkConditions(a.conditions, run, ctx).ok) out.push(run);
    }
  }
  return out.sort((x, y) => x.dueAt.getTime() - y.dueAt.getTime());
}

// ---------------------------------------------------------------------------
// Utførelse
// ---------------------------------------------------------------------------

export interface SinkMessage {
  booking?: AutoBooking;
  guest?: AutoGuest;
  property?: AutoProperty;
  conversationId?: string | null;
  body: string;
  subject?: string;
  medium: "channel" | "email" | "sms";
  draft: boolean;
  templateId?: string | null;
  automationId: string;
  /** Firmanavnet til verten (avsendernavn på e-post). */
  orgName?: string;
  /** Hvilken ferdigoppskrift automasjonen kom fra, hvis noen. */
  preset?: string | null;
}

export interface SinkTask {
  title: string;
  type: TaskKind;
  description?: string;
  propertyId: string;
  bookingId?: string;
  assignee?: string | null;
  due: Date;
  priority: "low" | "normal" | "high" | "urgent";
  checklist: string[];
  automationId: string;
}

export interface SinkNotification {
  to: string;
  via: "app" | "email" | "sms";
  title: string;
  body: string;
  propertyId?: string;
  bookingId?: string;
  automationId: string;
}

/** Der handlingene faktisk havner. */
export interface AutomationSink {
  /** `note` beskriver hvordan meldingen gikk ut (vises i kjøreloggen), f.eks. «E-post sendt til gjesten». */
  sendMessage(m: SinkMessage): Promise<{ ref?: string | null; note?: string }>;
  createTask(t: SinkTask): Promise<{ ref?: string | null }>;
  notify(n: SinkNotification): Promise<{ ref?: string | null }>;
  addTag(target: "guest" | "booking", id: string, tag: string): Promise<void>;
  /**
   * Valgfri: verdier for variabler som må hentes ved sending (dørkode, ID-lenke, tilleggsbutikk).
   * Ved dryRun skal den ikke ha bivirkninger.
   */
  resolveVariables?(keys: string[], run: PlannedRun, opts: { dryRun: boolean }): Promise<Record<string, string | undefined>>;
  /** Valgfri AI-tilpasning (oversett/personaliser). Returnerer teksten uendret hvis AI ikke er satt opp. */
  personalize?(text: string, run: PlannedRun): Promise<string>;
}

function taskDue(a: CreateTaskAction, run: PlannedRun): Date {
  const b = run.booking;
  const p = run.property;
  let base: Date;
  if (a.dueRelativeTo === "check_in" && b) {
    base = timeTriggerDueAt({ type: "check_in", offsetDays: 0 }, b, p);
  } else if (a.dueRelativeTo === "check_out" && b) {
    base = timeTriggerDueAt({ type: "check_out", offsetDays: 0 }, b, p);
  } else {
    base = run.dueAt;
  }
  return new Date(base.getTime() + (a.dueOffsetHours ?? 0) * 3_600_000);
}

function resolveAssignee(raw: string | null | undefined, run: PlannedRun) {
  if (!raw) return null;
  if (raw === "property_cleaner") return run.property?.cleaner ?? null;
  if (raw === "property_owner") return run.property?.owner ?? null;
  return raw;
}

async function executeAction(action: Action, run: PlannedRun, ctx: AutomationContext, sink: AutomationSink, dryRun: boolean): Promise<ActionResult> {
  const rctx = { booking: run.booking, guest: run.guest, property: run.property, hostName: ctx.hostName, orgName: ctx.orgName };
  switch (action.type) {
    case "send_message": {
      if (!run.booking && !run.message) return { type: action.type, ok: false, detail: "Ingen booking eller samtale å sende til" };
      const dynamic = usedVariables(action.body).filter((k) => DYNAMIC_VARIABLES.has(k));
      const extra = dynamic.length && sink.resolveVariables ? await sink.resolveVariables(dynamic, run, { dryRun }) : {};
      const r = renderTemplate(action.body, rctx, extra);
      if (r.unknown.length) return { type: action.type, ok: false, detail: `Ukjente variabler: ${r.unknown.join(", ")}` };
      let body = r.text;
      if (action.aiPersonalize && sink.personalize && !dryRun) body = await sink.personalize(body, run);
      const subject = action.subject ? renderTemplate(action.subject, rctx).text : undefined;
      const draft = !!action.requireApproval || r.missing.length > 0;
      if (dryRun) return { type: action.type, ok: true, detail: body };
      const res = await sink.sendMessage({
        booking: run.booking,
        guest: run.guest,
        property: run.property,
        conversationId: run.message?.conversationId,
        body,
        subject,
        medium: action.medium,
        draft,
        templateId: action.templateId,
        automationId: run.automation.id,
        orgName: ctx.orgName,
        preset: run.automation.preset ?? null,
      });
      if (res.note) return { type: action.type, ok: true, detail: res.note, ref: res.ref };
      const note = r.missing.length ? ` (lagt som utkast: mangler ${r.missing.join(", ")})` : draft ? " (utkast til godkjenning)" : "";
      return { type: action.type, ok: true, detail: `Melding ${draft ? "klar" : "sendt"}${note}`, ref: res.ref };
    }
    case "create_task": {
      const propertyId = run.property?.id ?? run.booking?.propertyId ?? run.task?.propertyId;
      if (!propertyId) return { type: action.type, ok: false, detail: "Mangler eiendom for oppgaven" };
      const title = renderTemplate(action.title, rctx).text;
      const due = taskDue(action, run);
      if (dryRun) return { type: action.type, ok: true, detail: `${title} (frist ${due.toISOString()})` };
      const res = await sink.createTask({
        title,
        type: action.taskType,
        description: action.description ? renderTemplate(action.description, rctx).text : undefined,
        propertyId,
        bookingId: run.booking?.id,
        assignee: resolveAssignee(action.assignee, run),
        due,
        priority: action.priority ?? "normal",
        checklist: action.checklist ?? [],
        automationId: run.automation.id,
      });
      return { type: action.type, ok: true, detail: `Oppgave opprettet: ${title}`, ref: res.ref };
    }
    case "notify": {
      const body = renderTemplate(action.message, rctx).text;
      if (dryRun) return { type: action.type, ok: true, detail: body };
      const res = await sink.notify({
        to: resolveAssignee(action.to, run) ?? action.to,
        via: action.via,
        title: run.automation.name,
        body,
        propertyId: run.property?.id,
        bookingId: run.booking?.id,
        automationId: run.automation.id,
      });
      return { type: action.type, ok: true, detail: `Varsel til ${action.to}`, ref: res.ref };
    }
    case "add_tag": {
      const id = action.target === "guest" ? run.guest?.id : run.booking?.id;
      if (!id) return { type: action.type, ok: false, detail: `Fant ingen ${action.target === "guest" ? "gjest" : "booking"}` };
      if (!dryRun) await sink.addTag(action.target, id, action.tag);
      return { type: action.type, ok: true, detail: `Merket med «${action.tag}»` };
    }
  }
}

export async function executeRun(
  run: PlannedRun,
  ctx: AutomationContext,
  sink: AutomationSink,
  opts: { now: Date; dryRun?: boolean; newId: () => string },
): Promise<AutomationRun> {
  const results: ActionResult[] = [];
  for (const action of run.automation.actions) {
    try {
      results.push(await executeAction(action, run, ctx, sink, !!opts.dryRun));
    } catch (e) {
      results.push({ type: action.type, ok: false, detail: e instanceof Error ? e.message : String(e) });
    }
  }
  const failed = results.some((r) => !r.ok);
  return {
    id: opts.newId(),
    automationId: run.automation.id,
    automationName: run.automation.name,
    bookingId: run.booking?.id ?? null,
    dedupeKey: run.dedupeKey,
    status: opts.dryRun ? "dry_run" : failed ? "failed" : "success",
    dueAt: run.dueAt.toISOString(),
    executedAt: opts.now.toISOString(),
    reason: failed ? results.filter((r) => !r.ok).map((r) => r.detail).join("; ") : null,
    results,
  };
}

export function skippedRun(s: { run: PlannedRun; reason: string }, now: Date, id: string): AutomationRun {
  return {
    id,
    automationId: s.run.automation.id,
    automationName: s.run.automation.name,
    bookingId: s.run.booking?.id ?? null,
    dedupeKey: s.run.dedupeKey,
    status: "skipped",
    dueAt: s.run.dueAt.toISOString(),
    executedAt: now.toISOString(),
    reason: s.reason,
    results: [],
  };
}
