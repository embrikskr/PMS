/**
 * Renholder-appen (/renhold): mobilvisning for renholdere, vaktmestere og vaskebyråer.
 * Tilgang med en personlig, signert lenke (ingen innlogging, slik Hostaway og Uplisting gjør det),
 * så eksterne vaskebyråer slipper egen konto. Lenken gir bare tilgang til egne oppgaver.
 */
import { randomUUID } from "node:crypto";
import type { Task } from "@/lib/app/types";
import { cleanerCodeForBooking } from "@/lib/locks/service";
import * as source from "@/lib/ops/source";
import { signLink, verifyLink } from "@/lib/ops/sign";
import { isoDay, zonedTime } from "@/lib/ops/time";
import { appUrl } from "@/lib/payments/config";
import { adjustWood, recordMeter, usageForBooking } from "@/lib/cabin/service";
import { getCabinStore } from "@/lib/cabin/store";

export class StaffError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export interface TaskReport {
  taskId: string;
  organizationId: string;
  photos: { id: string; url: string; at: string; by: string }[];
  issues: { id: string; text: string; at: string; by: string; taskId: string | null }[];
  startedAt: string | null;
  finishedAt: string | null;
}

const g = globalThis as unknown as { __fjordlyTaskReports?: Map<string, TaskReport> };
const reports = () => (g.__fjordlyTaskReports ??= new Map());

function reportFor(orgId: string, taskId: string): TaskReport {
  const key = `${orgId}:${taskId}`;
  if (!reports().has(key)) reports().set(key, { taskId, organizationId: orgId, photos: [], issues: [], startedAt: null, finishedAt: null });
  return reports().get(key)!;
}

export interface StaffSession {
  orgId: string;
  name: string;
}

/** Personlig lenke til renholder-appen. Gyldig i 180 dager; lag ny for å stenge en gammel ute. */
export function staffLink(orgId: string, name: string) {
  return `${appUrl()}/renhold?t=${signLink("staff", `${orgId}:${name}`, 180)}`;
}

export function staffSession(token: string | null | undefined): StaffSession | null {
  const v = verifyLink("staff", token);
  if (!v) return null;
  const i = v.indexOf(":");
  return { orgId: v.slice(0, i), name: v.slice(i + 1) };
}

/** Demo uten lenke (bare utenfor produksjon): velg person fra teamet. */
export const staffDemoAllowed = () => process.env.NODE_ENV !== "production" || process.env.FJORDLY_ALLOW_DEMO_AUTH === "on";

export async function myTasks(s: StaffSession) {
  const today = source.today();
  const horizon = source.days(7);
  const tasks = (await source.listTasks(s.orgId)).filter(
    (t) => t.assignee === s.name && ((t.status !== "done" && t.due <= horizon) || (t.status === "done" && isoDay(t.due) === isoDay(today))),
  );
  const properties = await source.listProperties(s.orgId);
  return tasks
    .sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || +a.due - +b.due || (a.priority === "høy" ? -1 : 1))
    .map((t) => {
      const p = properties.find((x) => x.id === t.propertyId);
      return {
        id: t.id,
        title: t.title,
        type: t.type,
        status: t.status,
        priority: t.priority,
        due: t.due.toISOString(),
        overdue: t.status !== "done" && isoDay(t.due) < isoDay(today),
        progress: t.checklist.length ? t.checklist.filter((c) => c.done).length / t.checklist.length : 0,
        property: p ? { name: p.nickname || p.name, city: p.city, image: p.images[0] ?? null } : null,
      };
    });
}

async function ownTask(s: StaffSession, taskId: string): Promise<Task> {
  const t = await source.getTask(s.orgId, taskId);
  if (!t || t.assignee !== s.name) throw new StaffError("Fant ikke oppgaven", 404);
  return t;
}

export async function taskDetail(s: StaffSession, taskId: string) {
  const t = await ownTask(s, taskId);
  const p = await source.getProperty(s.orgId, t.propertyId);
  if (!p) throw new StaffError("Fant ikke eiendommen", 404);
  const bookings = (await source.listBookings(s.orgId, { propertyId: p.id })).filter((b) => b.status !== "avbestilt");
  const prev = t.bookingId ? bookings.find((b) => b.id === t.bookingId) ?? null : null;
  // Neste gjest: første ankomst samme dag eller etter oppgavens frist.
  const next = bookings.filter((b) => isoDay(b.checkIn) >= isoDay(t.due) && b.id !== prev?.id).sort((a, b) => +a.checkIn - +b.checkIn)[0] ?? null;
  const nextGuest = next ? await source.getGuest(s.orgId, next.guestId) : null;
  const cabin = await getCabinStore().getSettings(s.orgId, p.id);
  const orders = next ? (await getCabinStore().listOrders(s.orgId, next.id)).filter((o) => o.status === "betalt" || o.status === "levert") : [];
  const codes = prev ? await cleanerCodeForBooking(s.orgId, prev.id) : [];
  const r = reportFor(s.orgId, t.id);
  return {
    task: { id: t.id, title: t.title, type: t.type, status: t.status, priority: t.priority, due: t.due.toISOString(), checklist: t.checklist },
    property: {
      id: p.id,
      name: p.name,
      city: p.city,
      image: p.images[0] ?? null,
      checkInTime: p.checkInTime,
      checkOutTime: p.checkOutTime,
      lockType: p.lockType,
      mapsUrl: p.latitude !== null ? `https://www.google.com/maps/search/?api=1&query=${p.latitude},${p.longitude}` : null,
    },
    doorCodes: codes,
    sameDayTurnover: Boolean(prev && next && isoDay(prev.checkOut) === isoDay(next.checkIn)),
    nextArrival: next
      ? {
          at: zonedTime(isoDay(next.checkIn), p.checkInTime, p.timezone).toISOString(),
          guests: next.adults + next.children,
          children: next.children,
          nights: next.nights,
          firstName: nextGuest?.name.split(" ")[0] ?? "",
          language: nextGuest?.language ?? "nb",
          extras: orders.flatMap((o) => o.items.map((i) => (i.quantity > 1 ? `${i.name} × ${i.quantity}` : i.name))),
        }
      : null,
    cabin: cabin.enabled ? { woodStock: cabin.woodStock, woodPerStay: cabin.woodPerStay, waterType: cabin.waterType, metered: cabin.powerBilling === "etter_forbruk" } : null,
    usage: prev ? await usageForBooking(s.orgId, prev.id) : null,
    report: r,
  };
}

export type StaffAction =
  | { type: "start" }
  | { type: "check"; index: number; done: boolean }
  | { type: "photo"; dataUrl: string }
  | { type: "issue"; text: string; urgent?: boolean }
  | { type: "meter"; kwh: number; phase: "inn" | "ut" }
  | { type: "wood"; used: number }
  | { type: "done" }
  | { type: "reopen" };

const MAX_PHOTO_BYTES = 700_000;

export async function applyStaffAction(s: StaffSession, taskId: string, a: StaffAction) {
  const t = await ownTask(s, taskId);
  const r = reportFor(s.orgId, t.id);
  const now = new Date().toISOString();
  switch (a.type) {
    case "start":
      r.startedAt ??= now;
      if (t.status === "todo") await source.updateTask(s.orgId, t.id, { status: "doing" });
      break;
    case "check": {
      if (!(a.index >= 0 && a.index < t.checklist.length)) throw new StaffError("Ukjent punkt");
      const checklist = t.checklist.map((c, i) => (i === a.index ? { ...c, done: Boolean(a.done) } : c));
      await source.updateTask(s.orgId, t.id, { checklist, ...(t.status === "todo" ? { status: "doing" as const } : {}) });
      r.startedAt ??= now;
      break;
    }
    case "photo": {
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(a.dataUrl)) throw new StaffError("Ugyldig bilde");
      if (a.dataUrl.length > MAX_PHOTO_BYTES * 1.37) throw new StaffError("Bildet er for stort");
      if (r.photos.length >= 30) throw new StaffError("Maks 30 bilder per oppgave");
      // I live-modus lastes bildet opp til Supabase Storage (bøtta task-photos) og URL-en lagres i tasks.photos.
      r.photos.push({ id: randomUUID(), url: a.dataUrl, at: now, by: s.name });
      break;
    }
    case "issue": {
      const text = a.text.trim().slice(0, 1000);
      if (!text) throw new StaffError("Skriv hva som er galt");
      const team = await source.listTeam(s.orgId);
      const fixer = team.find((m) => /vaktmester/i.test(m.role)) ?? team.find((m) => /admin|eier/i.test(m.role)) ?? team[0];
      const issueTask = await source.createTask(s.orgId, {
        title: `Avvik: ${text.slice(0, 60)}${text.length > 60 ? "…" : ""}`,
        type: "Vedlikehold",
        propertyId: t.propertyId,
        bookingId: t.bookingId,
        assignee: fixer?.name ?? s.name,
        due: source.today(),
        status: "todo",
        priority: a.urgent ? "høy" : "normal",
        checklist: [{ label: `${text} (meldt av ${s.name})`, done: false }],
        autoCreated: true,
      });
      r.issues.push({ id: randomUUID(), text, at: now, by: s.name, taskId: issueTask.id });
      break;
    }
    case "meter": {
      const p = await source.getProperty(s.orgId, t.propertyId);
      const bookings = p ? (await source.listBookings(s.orgId, { propertyId: p.id })).filter((b) => b.status !== "avbestilt") : [];
      // "ut" hører til gjesten som reiste; "inn" til neste gjest.
      const bookingId = a.phase === "ut" ? t.bookingId : (bookings.filter((b) => isoDay(b.checkIn) >= isoDay(t.due)).sort((x, y) => +x.checkIn - +y.checkIn)[0]?.id ?? null);
      return recordMeter(s.orgId, { propertyId: t.propertyId, bookingId: bookingId ?? null, phase: a.phase, kwh: Number(a.kwh), by: s.name });
    }
    case "wood":
      return adjustWood(s.orgId, t.propertyId, -Math.abs(Math.round(a.used)), s.name, "Lagt fram til gjest");
    case "done": {
      const missing = t.checklist.filter((c) => !c.done).length;
      if (missing > 0) throw new StaffError(`${missing} punkt på sjekklisten er ikke krysset av`);
      if (t.type === "Vask" && r.photos.length === 0) throw new StaffError("Ta minst ett bilde før du melder ferdig");
      r.finishedAt = now;
      await source.updateTask(s.orgId, t.id, { status: "done" });
      break;
    }
    case "reopen":
      r.finishedAt = null;
      await source.updateTask(s.orgId, t.id, { status: "doing" });
      break;
    default:
      throw new StaffError("Ukjent handling");
  }
  return { ok: true };
}

/** For dashboardet: rapport (bilder, avvik, tid) for en oppgave. */
export function taskReport(orgId: string, taskId: string): TaskReport | null {
  return reports().get(`${orgId}:${taskId}`) ?? null;
}

export async function staffLinks(orgId: string) {
  const team = await source.listTeam(orgId);
  const properties = await source.listProperties(orgId);
  const names = new Set([...team.map((m) => m.name), ...properties.map((p) => p.cleaner)]);
  return [...names].map((name) => ({ name, role: team.find((m) => m.name === name)?.role ?? "Ekstern", link: staffLink(orgId, name) }));
}
