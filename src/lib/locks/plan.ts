/**
 * Finner ut hvilke koder som må lages, flyttes eller fjernes. Ren funksjon uten sideeffekter,
 * så den er lett å teste; service.ts utfører planen mot låsleverandøren.
 */
import type { Booking } from "@/lib/app/types";
import { cleanerWindow, guestWindow, type CodeWindow } from "./window";
import type { AccessCode, LockSettings, SmartLock } from "./types";

export type PlanAction =
  | { type: "create"; lock: SmartLock; bookingId: string; kind: "guest" | "cleaner"; window: CodeWindow; name: string }
  | { type: "reschedule"; code: AccessCode; window: CodeWindow }
  | { type: "remove"; code: AccessCode; reason: string }
  | { type: "expire"; code: AccessCode };

export interface PlanProperty {
  id: string;
  checkInTime: string;
  checkOutTime: string;
  timezone: string;
}

export interface PlanInput {
  now: Date;
  settings: LockSettings;
  bookings: (Pick<Booking, "id" | "code" | "propertyId" | "checkIn" | "checkOut" | "status"> & { guestName?: string })[];
  properties: PlanProperty[];
  locks: SmartLock[];
  codes: AccessCode[];
}

const LIVE: Booking["status"][] = ["bekreftet", "innsjekket"];
const OPEN_CODE: AccessCode["status"][] = ["pending", "setting", "active", "failed"];

const sameWindow = (c: AccessCode, w: CodeWindow) =>
  new Date(c.startsAt).getTime() === w.startsAt.getTime() && new Date(c.endsAt).getTime() === w.endsAt.getTime();

export function planCodes(input: PlanInput): PlanAction[] {
  const { now, settings } = input;
  const actions: PlanAction[] = [];
  const horizon = now.getTime() + settings.horizonDays * 86400000;
  const propById = new Map(input.properties.map((p) => [p.id, p]));
  const locksByProp = new Map<string, SmartLock[]>();
  for (const l of input.locks) {
    if (!l.propertyId) continue;
    locksByProp.set(l.propertyId, [...(locksByProp.get(l.propertyId) ?? []), l]);
  }
  const bookingById = new Map(input.bookings.map((b) => [b.id, b]));
  const handled = new Set<string>();

  // 1) Eksisterende koder: utløpt, avbestilt eller flyttet?
  for (const c of input.codes) {
    if (!OPEN_CODE.includes(c.status)) continue;
    if (new Date(c.endsAt).getTime() <= now.getTime()) {
      actions.push({ type: "expire", code: c });
      continue;
    }
    if (!c.bookingId || c.kind === "manual") continue;
    const b = bookingById.get(c.bookingId);
    const lock = input.locks.find((l) => l.id === c.lockId);
    if (!b || !LIVE.includes(b.status)) {
      actions.push({ type: "remove", code: c, reason: b ? "Bookingen er avbestilt" : "Bookingen finnes ikke lenger" });
      continue;
    }
    if (!lock || lock.propertyId !== b.propertyId) {
      actions.push({ type: "remove", code: c, reason: "Låsen er flyttet fra eiendommen" });
      continue;
    }
    const p = propById.get(b.propertyId);
    if (!p) continue;
    if (c.kind === "guest") {
      const w = guestWindow(b, p, settings);
      if (!sameWindow(c, w)) actions.push({ type: "reschedule", code: c, window: w });
    }
    handled.add(`${c.kind}:${c.bookingId}:${c.lockId}`);
  }

  if (!settings.autoCodes) return actions;

  // 2) Nye koder for bookinger innenfor horisonten.
  const byProperty = new Map<string, typeof input.bookings>();
  for (const b of input.bookings) {
    if (!LIVE.includes(b.status)) continue;
    byProperty.set(b.propertyId, [...(byProperty.get(b.propertyId) ?? []), b]);
  }
  for (const [propertyId, list] of byProperty) {
    const p = propById.get(propertyId);
    const locks = locksByProp.get(propertyId) ?? [];
    if (!p || locks.length === 0) continue;
    const sorted = [...list].sort((a, b) => +a.checkIn - +b.checkIn);
    sorted.forEach((b, i) => {
      const gw = guestWindow(b, p, settings);
      if (gw.endsAt.getTime() > now.getTime() && gw.startsAt.getTime() <= horizon) {
        for (const lock of locks) {
          if (handled.has(`guest:${b.id}:${lock.id}`)) continue;
          actions.push({ type: "create", lock, bookingId: b.id, kind: "guest", window: gw, name: codeName("Gjest", b) });
        }
      }
      if (settings.cleanerCodes) {
        const next = sorted[i + 1] ?? null;
        const cw = cleanerWindow(b.checkOut, next?.checkIn ?? null, p);
        if (cw.endsAt.getTime() > now.getTime() && cw.startsAt.getTime() <= horizon && cw.endsAt > cw.startsAt) {
          for (const lock of locks) {
            if (handled.has(`cleaner:${b.id}:${lock.id}`)) continue;
            actions.push({ type: "create", lock, bookingId: b.id, kind: "cleaner", window: cw, name: codeName("Renhold", b) });
          }
        }
      }
    });
  }
  return actions;
}

/** Kort navn som passer i låsens app (Nuki tillater maks 20 tegn). */
export function codeName(prefix: string, b: { code: string; guestName?: string }): string {
  const first = b.guestName?.split(" ")[0];
  const name = first && prefix === "Gjest" ? `${first} ${b.code}` : `${prefix} ${b.code}`;
  return name.slice(0, 20);
}
