/**
 * Vaskeappen (/renhold): mobilvisning for vaskere, vaktmestere og vaskebyråer, uten innlogging.
 *
 * Tilgang: hver vasker har sin egen hemmelige lenke. Tokenet er tilfeldig (256 bit) og lagres bare
 * som sha256-hash på vasker-raden, så verten kan trekke den tilbake og lage ny. Vaskeren ser bare
 * oppgaver som er tildelt hen, og bare det oppgaven trenger: aldri gjestens navn, kontaktinfo
 * eller beløp.
 */
import { randomBytes } from "node:crypto";
import { img } from "@/lib/app/data";
import type { Task } from "@/lib/app/types";
import { adjustWood, recordMeter, usageForBooking } from "@/lib/cabin/service";
import { getCabinStore } from "@/lib/cabin/store";
import { sendEmail, emailLayout, escapeHtml } from "@/lib/email";
import { cleanerCodeForBooking } from "@/lib/locks/service";
import * as source from "@/lib/ops/source";
import { isoDay, zonedTime } from "@/lib/ops/time";
import { appUrl } from "@/lib/payments/config";
import { reportError } from "@/lib/observability";
import { managerEmails, orgLocale, propertyPlace, taskNote } from "./extras";
import { tasksText } from "@/i18n/messages/app/tasks";
import { isStaffLang, type StaffKey, type StaffLang } from "./i18n";
import { applyTemplateToTask, createIssueTask, missingPhotos } from "./routines";
import { getStaffStore, hashToken, newId, type Cleaner, type IssueSeverity } from "./store";

/** Feil som vises til vaskeren. `key` oversettes i ruten til vaskerens språk. */
export class StaffError extends Error {
  constructor(
    message: string,
    public status = 400,
    public key: StaffKey = "errGeneric",
    public vars: Record<string, string | number> = {},
  ) {
    super(message);
  }
}

export interface StaffSession {
  orgId: string;
  cleanerId: string;
  name: string;
  lang: StaffLang;
}

export const STAFF_COOKIE = "fj_renhold";
/** Hvor lenge telefonen husker lenken (cookie). Lenken selv virker til verten trekker den tilbake. */
export const STAFF_COOKIE_DAYS = 180;

// ---------------------------------------------------------------------------
// Lenke og sesjon
// ---------------------------------------------------------------------------

export function newStaffToken(): string {
  return randomBytes(32).toString("base64url");
}

export function staffLinkFor(token: string): string {
  return `${appUrl()}/renhold/k/${token}`;
}

/** Lager ny lenke for vaskeren. Den gamle slutter å virke med en gang. Tokenet returneres bare her. */
export async function rotateStaffToken(orgId: string, cleanerId: string): Promise<{ cleaner: Cleaner; link: string }> {
  const store = getStaffStore();
  const c = await store.getCleaner(orgId, cleanerId);
  if (!c) throw new StaffError("Fant ikke vaskeren", 404);
  const token = newStaffToken();
  const cleaner = await store.saveCleaner({ ...c, tokenHash: hashToken(token), tokenCreatedAt: new Date().toISOString(), tokenLastUsedAt: null });
  return { cleaner, link: staffLinkFor(token) };
}

/** Trekker lenken tilbake. Vaskeren mister tilgangen med en gang. */
export async function revokeStaffToken(orgId: string, cleanerId: string): Promise<Cleaner> {
  const store = getStaffStore();
  const c = await store.getCleaner(orgId, cleanerId);
  if (!c) throw new StaffError("Fant ikke vaskeren", 404);
  return store.saveCleaner({ ...c, tokenHash: null, tokenCreatedAt: null, tokenLastUsedAt: null });
}

/** Slår opp vaskeren fra tokenet. null hvis tokenet er ukjent, trukket tilbake eller vaskeren er deaktivert. */
export async function staffSession(token: string | null | undefined): Promise<StaffSession | null> {
  if (!token || token.length < 8 || token.length > 200) return null;
  const store = getStaffStore();
  const c = await store.findCleanerByTokenHash(hashToken(token));
  if (!c || !c.active) return null;
  // Sist brukt oppdateres høyst én gang i timen.
  if (!c.tokenLastUsedAt || Date.now() - new Date(c.tokenLastUsedAt).getTime() > 3600e3) {
    await store.saveCleaner({ ...c, tokenLastUsedAt: new Date().toISOString() }).catch(() => undefined);
  }
  return { orgId: c.organizationId, cleanerId: c.id, name: c.name, lang: c.language };
}

export async function setStaffLanguage(s: StaffSession, lang: string) {
  if (!isStaffLang(lang)) throw new StaffError("Ukjent språk");
  const store = getStaffStore();
  const c = await store.getCleaner(s.orgId, s.cleanerId);
  if (c) await store.saveCleaner({ ...c, language: lang });
  return { ok: true, lang };
}

// ---------------------------------------------------------------------------
// Oppgaver
// ---------------------------------------------------------------------------

const startOfToday = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

export async function myTasks(s: StaffSession) {
  const today = startOfToday();
  const horizon = new Date(today.getTime() + 14 * 86400000);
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
        due: isoDay(t.due),
        overdue: t.status !== "done" && isoDay(t.due) < isoDay(today),
        progress: t.checklist.length ? t.checklist.filter((c) => c.done).length / t.checklist.length : 0,
        property: p ? { name: p.nickname || p.name, city: p.city, image: img(p.images[0], 240) || null, checkOutTime: p.checkOutTime } : null,
      };
    });
}

/** Oppgaven må finnes i vaskerens organisasjon OG være tildelt vaskeren. */
async function ownTask(s: StaffSession, taskId: string): Promise<Task> {
  const t = await source.getTask(s.orgId, taskId);
  if (!t || t.assignee !== s.name) throw new StaffError("Fant ikke oppgaven", 404, "errNotFound");
  return t;
}

export function minutesBetween(startedAt: string | null, finishedAt: string | null): number | null {
  if (!startedAt || !finishedAt) return null;
  const ms = new Date(finishedAt).getTime() - new Date(startedAt).getTime();
  return ms >= 0 ? Math.round(ms / 60000) : null;
}

export async function taskDetail(s: StaffSession, taskId: string) {
  // Riktig sjekklistemal (per rom, med bildekrav) legges på første gang oppgaven åpnes, hvis den ikke er rørt.
  const t = await applyTemplateToTask(s.orgId, await ownTask(s, taskId));
  const store = getStaffStore();
  const p = t.propertyId ? await source.getProperty(s.orgId, t.propertyId) : null;
  if (!p) throw new StaffError("Fant ikke eiendommen", 404, "errNotFound");
  const bookings = (await source.listBookings(s.orgId, { propertyId: p.id })).filter((b) => b.status !== "avbestilt" && (b.kind ?? "reservation") === "reservation");
  const prev = t.bookingId ? bookings.find((b) => b.id === t.bookingId) ?? null : null;
  // Neste ankomst: første innsjekk samme dag eller etter oppgavens frist.
  const next = bookings.filter((b) => isoDay(b.checkIn) >= isoDay(t.due) && b.id !== prev?.id).sort((a, b) => +a.checkIn - +b.checkIn)[0] ?? null;
  const [cabin, setup, place, note, report, photos, issues] = await Promise.all([
    getCabinStore().getSettings(s.orgId, p.id),
    store.listPropertyCleaning(s.orgId).then((l) => l.find((x) => x.propertyId === p.id) ?? null),
    propertyPlace(s.orgId, p.id),
    taskNote(s.orgId, t.id),
    store.getReport(s.orgId, t.id),
    store.listPhotos(s.orgId, t.id),
    store.listIssues(s.orgId, { taskId: t.id }),
  ]);
  const orders = next ? (await getCabinStore().listOrders(s.orgId, next.id)).filter((o) => o.status === "betalt" || o.status === "levert") : [];
  // Dørkode: bare en kode verten selv har lagt inn, eller en ekte kode fra smartlåsen.
  const lockCodes = prev ? await cleanerCodeForBooking(s.orgId, prev.id).catch(() => []) : [];
  const doorCode = setup?.doorCode.trim() || lockCodes[0]?.code || null;
  const urls = await store.photoUrls(photos);
  const lat = place.latitude ?? p.latitude;
  const lon = place.longitude ?? p.longitude;
  const mapsQuery = place.address ? encodeURIComponent(place.address) : lat !== null && lon !== null ? `${lat},${lon}` : null;
  return {
    task: { id: t.id, title: t.title, type: t.type, status: t.status, priority: t.priority, due: isoDay(t.due), checklist: t.checklist },
    property: {
      id: p.id,
      name: p.name,
      city: p.city,
      address: place.address,
      image: img(p.images[0], 900) || null,
      checkInTime: p.checkInTime,
      checkOutTime: p.checkOutTime,
      mapsUrl: mapsQuery ? `https://www.google.com/maps/search/?api=1&query=${mapsQuery}` : null,
    },
    doorCode,
    hostNotes: [setup?.cleanerNote.trim(), note].filter((x): x is string => Boolean(x)),
    sameDayTurnover: Boolean(next && isoDay(next.checkIn) === isoDay(t.due)),
    // Bare det vaskeren trenger: tidspunkt og antall. Ikke navn, kontaktinfo eller beløp.
    nextArrival: next
      ? {
          at: zonedTime(isoDay(next.checkIn), p.checkInTime, p.timezone).toISOString(),
          guests: next.adults + next.children,
          children: next.children,
          nights: next.nights,
          extras: orders.flatMap((o) => o.items.map((i) => (i.quantity > 1 ? `${i.name} × ${i.quantity}` : i.name))),
        }
      : null,
    cabin: cabin.enabled ? { woodStock: cabin.woodStock, woodPerStay: cabin.woodPerStay, metered: cabin.powerBilling === "etter_forbruk" } : null,
    usage: prev && cabin.enabled && cabin.powerBilling === "etter_forbruk" ? await usageForBooking(s.orgId, prev.id).then((u) => (u ? { used: u.used } : null)) : null,
    report: {
      startedAt: report?.startedAt ?? null,
      finishedAt: report?.finishedAt ?? null,
      minutes: minutesBetween(report?.startedAt ?? null, report?.finishedAt ?? null),
      photos: photos.map((ph) => ({ id: ph.id, url: urls.get(ph.id) ?? "", issueId: ph.issueId })).filter((ph) => ph.url),
      issues: issues.map((i) => ({ id: i.id, text: i.text, severity: i.severity, status: i.status, hasTask: Boolean(i.followupTaskId) })),
    },
  };
}

export type StaffAction =
  | { type: "start" }
  | { type: "check"; index: number; done: boolean }
  | { type: "photo"; dataUrl: string }
  | { type: "itemPhoto"; index: number; dataUrl: string }
  | { type: "issue"; text: string; severity?: IssueSeverity; photos?: string[] }
  | { type: "meter"; kwh: number; phase: "inn" | "ut" }
  | { type: "wood"; used: number }
  | { type: "done" }
  | { type: "reopen" };

/** Nettleseren skalerer ned til ca. 1280 px JPEG før opplasting; dette er øvre grense på serveren. */
export const MAX_PHOTO_BYTES = 700_000;
export const MAX_PHOTOS_PER_TASK = 30;

function checkPhoto(dataUrl: unknown): asserts dataUrl is string {
  if (typeof dataUrl !== "string" || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) throw new StaffError("Ugyldig bilde", 400, "errInvalidPhoto");
  if (dataUrl.length > MAX_PHOTO_BYTES * 1.37) throw new StaffError("Bildet er for stort", 413, "errPhotoTooBig");
}

export async function applyStaffAction(s: StaffSession, taskId: string, a: StaffAction) {
  const t = await ownTask(s, taskId);
  const store = getStaffStore();
  const now = new Date().toISOString();
  const report = (await store.getReport(s.orgId, t.id)) ?? { taskId: t.id, organizationId: s.orgId, startedAt: null, finishedAt: null, cleanerId: s.cleanerId, cleanerName: s.name };
  const markStarted = async () => {
    if (!report.startedAt) await store.saveReport({ ...report, startedAt: now, cleanerId: s.cleanerId, cleanerName: s.name });
  };
  switch (a?.type) {
    case "start":
      await markStarted();
      if (t.status === "todo") await source.updateTask(s.orgId, t.id, { status: "doing" });
      break;
    case "check": {
      if (!(Number.isInteger(a.index) && a.index >= 0 && a.index < t.checklist.length)) throw new StaffError("Ukjent punkt");
      const item = t.checklist[a.index];
      if (a.done && item.photo && !item.photoIds?.length) throw new StaffError("Ta bilde av punktet først", 400, "errItemPhoto");
      const checklist = t.checklist.map((c, i) => (i === a.index ? { ...c, done: Boolean(a.done) } : c));
      await source.updateTask(s.orgId, t.id, { checklist, ...(t.status === "todo" ? { status: "doing" as const } : {}) });
      await markStarted();
      break;
    }
    case "photo": {
      checkPhoto(a.dataUrl);
      if ((await store.listPhotos(s.orgId, t.id)).length >= MAX_PHOTOS_PER_TASK) throw new StaffError("Maks 30 bilder per oppgave", 400, "errMaxPhotos");
      await store.addPhoto({ id: newId(), organizationId: s.orgId, taskId: t.id, issueId: null, byName: s.name, createdAt: now }, a.dataUrl);
      break;
    }
    case "itemPhoto": {
      // Bilde av ett punkt på sjekklisten: lagres som vanlig bilde og krysser av punktet.
      if (!(Number.isInteger(a.index) && a.index >= 0 && a.index < t.checklist.length)) throw new StaffError("Ukjent punkt");
      checkPhoto(a.dataUrl);
      if ((await store.listPhotos(s.orgId, t.id)).length >= MAX_PHOTOS_PER_TASK) throw new StaffError("Maks 30 bilder per oppgave", 400, "errMaxPhotos");
      const photo = await store.addPhoto({ id: newId(), organizationId: s.orgId, taskId: t.id, issueId: null, byName: s.name, createdAt: now }, a.dataUrl);
      const checklist = t.checklist.map((c, i) => (i === a.index ? { ...c, done: true, photoIds: [...(c.photoIds ?? []), photo.id].slice(-5) } : c));
      await source.updateTask(s.orgId, t.id, { checklist, ...(t.status === "todo" ? { status: "doing" as const } : {}) });
      await markStarted();
      break;
    }
    case "issue": {
      const text = String(a.text ?? "").trim().slice(0, 1000);
      if (!text) throw new StaffError("Skriv hva som er galt", 400, "errIssueEmpty");
      const severity: IssueSeverity = a.severity === "lav" || a.severity === "høy" ? a.severity : "normal";
      const pics = Array.isArray(a.photos) ? a.photos.slice(0, 3) : [];
      pics.forEach(checkPhoto);
      if ((await store.listIssues(s.orgId, { taskId: t.id })).length >= 20) throw new StaffError("For mange avvik på samme oppgave", 429, "errTooMany");
      const issue = await store.saveIssue({
        id: newId(),
        organizationId: s.orgId,
        taskId: t.id,
        propertyId: t.propertyId || null,
        bookingId: t.bookingId ?? null,
        text,
        severity,
        status: "open",
        reportedBy: s.name,
        followupTaskId: null,
        createdAt: now,
        resolvedAt: null,
      });
      for (const dataUrl of pics) {
        await store.addPhoto({ id: newId(), organizationId: s.orgId, taskId: t.id, issueId: issue.id, byName: s.name, createdAt: now }, dataUrl);
      }
      // Avviket blir egen oppgave med en gang (status og ansvarlig settes i dashbordet). Feil her skal ikke stoppe meldingen.
      await createIssueTask(s.orgId, issue).catch((err) => reportError(err, { area: "other" }));
      if (severity === "høy") await alertManagers(s, t, text);
      break;
    }
    case "meter": {
      const p = await source.getProperty(s.orgId, t.propertyId);
      const bookings = p ? (await source.listBookings(s.orgId, { propertyId: p.id })).filter((b) => b.status !== "avbestilt") : [];
      // "ut" hører til gjesten som reiste; "inn" til neste gjest.
      const bookingId = a.phase === "inn" ? (bookings.filter((b) => isoDay(b.checkIn) >= isoDay(t.due)).sort((x, y) => +x.checkIn - +y.checkIn)[0]?.id ?? null) : t.bookingId;
      await recordMeter(s.orgId, { propertyId: t.propertyId, bookingId: bookingId ?? null, phase: a.phase === "inn" ? "inn" : "ut", kwh: Number(a.kwh), by: s.name });
      break;
    }
    case "wood":
      await adjustWood(s.orgId, t.propertyId, -Math.min(20, Math.abs(Math.round(Number(a.used)) || 0)), s.name, "Lagt fram til gjest");
      break;
    case "done": {
      const missing = t.checklist.filter((c) => !c.done).length;
      if (missing > 0) throw new StaffError(`${missing} punkt på sjekklisten er ikke krysset av`, 400, "errChecklist", { n: missing });
      const noPhoto = missingPhotos(t.checklist);
      if (noPhoto > 0) throw new StaffError(`${noPhoto} punkt mangler bilde`, 400, "errItemPhotos", { n: noPhoto });
      if (t.type === "Vask" && (await store.listPhotos(s.orgId, t.id)).filter((p) => !p.issueId).length === 0) {
        throw new StaffError("Ta minst ett bilde før du melder ferdig", 400, "errPhoto");
      }
      await store.saveReport({ ...report, startedAt: report.startedAt ?? now, finishedAt: now, cleanerId: s.cleanerId, cleanerName: s.name });
      await source.updateTask(s.orgId, t.id, { status: "done" });
      break;
    }
    case "reopen":
      await store.saveReport({ ...report, finishedAt: null });
      await source.updateTask(s.orgId, t.id, { status: "doing" });
      break;
    default:
      throw new StaffError("Ukjent handling");
  }
  return { ok: true };
}

/** Avvik som haster: lederne får e-post med en gang (uten persondata om gjesten). */
async function alertManagers(s: StaffSession, t: Task, text: string) {
  try {
    const to = await managerEmails(s.orgId);
    if (to.length === 0) return;
    const p = await source.getProperty(s.orgId, t.propertyId);
    const where = p ? p.nickname || p.name : "";
    const url = `${appUrl()}/app/oppgaver?vis=avvik`;
    // Lederne får varselet på organisasjonens språk (vaskerens egen tekst oversettes ikke).
    const m = tasksText[await orgLocale(s.orgId)].issueEmail;
    await sendEmail({
      to,
      subject: m.subject(where),
      text: `${m.intro(s.name, where)}\n\n${text}\n\n${m.see}: ${url}`,
      html: emailLayout(`<p>${escapeHtml(m.intro(s.name, where))}</p><p>${escapeHtml(text)}</p><p><a href="${url}">${escapeHtml(m.see)}</a></p>`, { title: m.title }),
      tag: "cleaner-issue",
    });
  } catch (err) {
    await reportError(err, { area: "other" });
  }
}
