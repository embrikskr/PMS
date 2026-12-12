/**
 * Hyttedrift: oppsalg til gjesten, brøyting ut fra værvarselet, frostvakt, strømmåler og ved.
 * Alt som skal gjøres ute på hytta blir en oppgave i oppgavelisten og i renholder-appen.
 */
import { randomUUID } from "node:crypto";
import { addDays } from "date-fns";
import { img } from "@/lib/app/data";
import type { Task } from "@/lib/app/types";
import * as source from "@/lib/ops/source";
import { signLink, verifyLink } from "@/lib/ops/sign";
import { isoDay, zonedTime } from "@/lib/ops/time";
import { appUrl, stripeConfig } from "@/lib/payments/config";
import { createPaymentRequest, onPaymentChanged } from "@/lib/payments/service";
import { getPaymentStore } from "@/lib/payments/store";
import { getStaffStore } from "@/lib/staff/store";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { toMinor } from "@/lib/billing/money";
import { addonLine, frostRisk, powerCost } from "./calc";
import { getCabinStore } from "./store";
import type { Addon, AddonOrder, CabinSettings, MeterReading } from "./types";
import { getForecast, minTemp, snowCm, type ForecastPoint } from "./weather";

export class CabinError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

type ForecastFn = (lat: number, lon: number) => Promise<ForecastPoint[]>;

const OPEN: Task["status"][] = ["todo", "doing"];

async function hasOpenTask(orgId: string, match: (t: Task) => boolean) {
  return (await source.listTasks(orgId)).some((t) => OPEN.includes(t.status) && match(t));
}

// ---------------------------------------------------------------------------
// Innstillinger og katalog
// ---------------------------------------------------------------------------

export async function saveCabinSettings(orgId: string, propertyId: string, patch: Partial<Omit<CabinSettings, "organizationId" | "propertyId">>) {
  if (!(await source.getProperty(orgId, propertyId))) throw new CabinError("Fant ikke eiendommen", 404);
  const store = getCabinStore();
  const cur = await store.getSettings(orgId, propertyId);
  const next: CabinSettings = { ...cur, ...patch, organizationId: orgId, propertyId };
  next.plowThresholdCm = clamp(next.plowThresholdCm, 1, 100);
  next.frostAlertC = clamp(next.frostAlertC, -40, 5);
  next.kwhPrice = clamp(next.kwhPrice, 0, 20);
  next.includedKwhPerNight = clamp(next.includedKwhPerNight, 0, 500);
  next.woodStock = clamp(Math.round(next.woodStock), 0, 1000);
  next.woodThreshold = clamp(Math.round(next.woodThreshold), 0, 100);
  next.woodPerStay = clamp(Math.round(next.woodPerStay), 0, 20);
  return store.saveSettings(next);
}

const clamp = (n: number, lo: number, hi: number) => (Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo);

export async function saveAddon(orgId: string, input: Partial<Addon> & { name: string; price: number }) {
  const store = getCabinStore();
  if (!input.name.trim()) throw new CabinError("Tillegget må ha et navn");
  if (!(input.price >= 0)) throw new CabinError("Ugyldig pris");
  const existing = input.id ? (await store.listAddons(orgId)).find((a) => a.id === input.id) : null;
  const addon: Addon = {
    id: existing?.id ?? randomUUID(),
    organizationId: orgId,
    propertyIds: input.propertyIds ?? existing?.propertyIds ?? null,
    name: input.name.trim().slice(0, 60),
    description: (input.description ?? existing?.description ?? "").slice(0, 300),
    price: Math.round(input.price * 100) / 100,
    unit: input.unit ?? existing?.unit ?? "per_opphold",
    vatKind: input.vatKind ?? existing?.vatKind ?? "extra_service",
    task: input.task !== undefined ? input.task : (existing?.task ?? null),
    orderDeadlineHours: input.orderDeadlineHours ?? existing?.orderDeadlineHours ?? 24,
    icon: input.icon ?? existing?.icon ?? "sparkles",
    active: input.active ?? existing?.active ?? true,
  };
  return store.saveAddon(addon);
}

// ---------------------------------------------------------------------------
// Gjestens tilleggsbestilling (/tillegg/[token])
// ---------------------------------------------------------------------------

/**
 * Kan gjester bestille og betale tillegg? Demo: ja (demobetaling). Ellers bare når kortbetaling
 * (Stripe) er satt opp. Uten det skjules butikken for gjester og merkes «Kommer snart» i dashbordet.
 */
export function addonShopEnabled(): boolean {
  return !isSupabaseConfigured || stripeConfig().enabled;
}

export function addonShopLink(orgId: string, bookingId: string, checkOut: Date) {
  const days = Math.max(1, Math.ceil((checkOut.getTime() - Date.now()) / 86400000) + 1);
  return `${appUrl()}/tillegg/${signLink("addons", `${orgId}:${bookingId}`, days)}`;
}

async function bookingFromToken(token: string) {
  const v = verifyLink("addons", token);
  if (!v) throw new CabinError("Lenken er ugyldig eller utløpt", 404);
  const [orgId, bookingId] = v.split(":");
  const booking = await source.getBooking(orgId, bookingId);
  if (!booking || booking.status === "avbestilt") throw new CabinError("Fant ikke bookingen", 404);
  const property = await source.getProperty(orgId, booking.propertyId);
  if (!property) throw new CabinError("Fant ikke eiendommen", 404);
  return { orgId, booking, property };
}

function arrival(booking: { checkIn: Date }, property: { checkInTime: string; timezone: string }) {
  return zonedTime(isoDay(booking.checkIn), property.checkInTime, property.timezone);
}

export async function addonShop(token: string, now = new Date()) {
  if (!addonShopEnabled()) throw new CabinError("Tillegg kan ikke bestilles på nett ennå.", 404);
  const { orgId, booking, property } = await bookingFromToken(token);
  await reconcileOrders(orgId);
  const guest = await source.getGuest(orgId, booking.guestId);
  const arrive = arrival(booking, property);
  const addons = (await getCabinStore().listAddons(orgId))
    .filter((a) => a.active && (!a.propertyIds || a.propertyIds.includes(property.id)))
    .map((a) => ({ ...a, available: arrive.getTime() - now.getTime() >= a.orderDeadlineHours * 3600e3 }));
  const orders = await getCabinStore().listOrders(orgId, booking.id);
  return {
    booking: { code: booking.code, checkIn: booking.checkIn.toISOString(), checkOut: booking.checkOut.toISOString(), nights: booking.nights, guests: booking.adults + booking.children },
    property: { name: property.name, image: img(property.images[0], 900) || null, country: property.countryCode },
    guestFirstName: guest?.name.split(" ")[0] ?? "",
    addons,
    orders: orders.filter((o) => o.status !== "kansellert").map((o) => ({ id: o.id, items: o.items, total: o.total, status: o.status, paymentId: o.paymentId })),
  };
}

export async function placeAddonOrder(token: string, choices: Record<string, number>, now = new Date()) {
  if (!addonShopEnabled()) throw new CabinError("Tillegg kan ikke bestilles på nett ennå.", 404);
  const { orgId, booking, property } = await bookingFromToken(token);
  const store = getCabinStore();
  const stay = { nights: booking.nights, guests: booking.adults + booking.children };
  const arrive = arrival(booking, property);
  const catalog = await store.listAddons(orgId);
  const lines = [];
  const picked: Addon[] = [];
  for (const [id, chosen] of Object.entries(choices)) {
    const a = catalog.find((x) => x.id === id && x.active && (!x.propertyIds || x.propertyIds.includes(property.id)));
    if (!a || !(chosen > 0)) continue;
    if (arrive.getTime() - now.getTime() < a.orderDeadlineHours * 3600e3) throw new CabinError(`Fristen for «${a.name}» har gått ut`);
    const line = addonLine(a, chosen, stay);
    if (line.quantity > 0) {
      lines.push(line);
      picked.push(a);
    }
  }
  if (lines.length === 0) throw new CabinError("Velg minst ett tillegg");
  const total = Math.round(lines.reduce((s, l) => s + l.total, 0) * 100) / 100;
  const guest = await source.getGuest(orgId, booking.guestId);

  const payment = await createPaymentRequest({
    organizationId: orgId,
    // Ingen bookingId: da ville betalingsmodulen bekreftet eller frigitt selve bookingen
    // når tilleggsbetalingen endrer status. Ordren kobles til betalingen via paymentId.
    bookingId: null,
    propertyId: property.id,
    guest: { name: guest?.name ?? "Gjest", email: guest?.email, phone: guest?.phone },
    stay: { propertyName: property.name, checkIn: isoDay(booking.checkIn), checkOut: isoDay(booking.checkOut), nights: booking.nights, guests: stay.guests, imageUrl: img(property.images[0], 900) || undefined },
    lines: lines.map((l) => ({ kind: l.vatKind, description: l.quantity > 1 ? `${l.name} × ${l.quantity}` : l.name, amount: toMinor(l.total) })),
    description: `Tillegg til ${booking.code}`,
    expiresInHours: 48,
  });

  const order: AddonOrder = {
    id: randomUUID(),
    organizationId: orgId,
    bookingId: booking.id,
    propertyId: property.id,
    items: lines,
    total,
    status: "bestilt",
    paymentId: payment.id,
    taskIds: [],
    createdAt: now.toISOString(),
  };
  await store.saveOrder(order);
  return { order, payUrl: `${appUrl()}/betal/${payment.id}` };
}

/** Oppgavene lages først når tillegget er betalt, så ingen fyrer opp en stamp som ikke er betalt. */
async function onOrderPaid(order: AddonOrder) {
  const store = getCabinStore();
  const booking = await source.getBooking(order.organizationId, order.bookingId);
  const property = await source.getProperty(order.organizationId, order.propertyId);
  if (!booking || !property) return;
  const catalog = await store.listAddons(order.organizationId);
  const arrive = arrival(booking, property);
  // Oppgaven går til eiendommens faste vasker (vaskerlisten), ellers står den som ikke tildelt.
  const staff = getStaffStore();
  const setup = (await staff.listPropertyCleaning(order.organizationId)).find((x) => x.propertyId === property.id);
  const fixed = setup?.cleanerId ? await staff.getCleaner(order.organizationId, setup.cleanerId) : null;
  const assignee = fixed?.active ? fixed.name : property.cleaner || "Ikke tildelt";
  const taskIds: string[] = [];
  for (const item of order.items) {
    const a = catalog.find((x) => x.id === item.addonId);
    if (!a?.task) continue;
    const t = await source.createTask(order.organizationId, {
      title: `${a.task.title}${item.quantity > 1 ? ` (${item.quantity})` : ""}`,
      type: a.task.type,
      propertyId: property.id,
      bookingId: booking.id,
      assignee,
      due: new Date(arrive.getTime() - a.task.hoursBeforeArrival * 3600e3),
      status: "todo",
      priority: "normal",
      checklist: [{ label: `${item.name}${item.quantity > 1 ? ` × ${item.quantity}` : ""} til ${booking.code}`, done: false }],
      autoCreated: true,
    });
    taskIds.push(t.id);
  }
  await store.saveOrder({ ...order, status: "betalt", taskIds });
}

/**
 * Lytteren under fanger betalinger i samme prosess. Webhooks kan treffe en annen instans, så
 * oversikten, gjestesiden og cron stemmer også av mot betalingene.
 */
export async function reconcileOrders(orgId: string) {
  const store = getCabinStore();
  const payments = getPaymentStore();
  for (const o of await store.listOrders(orgId)) {
    if (o.status !== "bestilt" || !o.paymentId) continue;
    const p = await payments.getPayment(o.paymentId);
    if (p?.status === "paid") await onOrderPaid(o);
    else if (p && ["cancelled", "expired"].includes(p.status)) await store.saveOrder({ ...o, status: "kansellert" });
  }
}

onPaymentChanged(async (p) => {
  if (p.status !== "paid") return;
  const store = getCabinStore();
  const order = (await store.listOrders(p.organizationId)).find((o) => o.paymentId === p.id);
  if (order && order.status === "bestilt") await onOrderPaid(order);
});

// ---------------------------------------------------------------------------
// Strøm og ved (registreres fra renholder-appen)
// ---------------------------------------------------------------------------

export async function recordMeter(orgId: string, input: { propertyId: string; bookingId: string | null; phase: "inn" | "ut"; kwh: number; by: string }) {
  if (!(input.kwh >= 0) || input.kwh > 10_000_000) throw new CabinError("Ugyldig målerstand");
  const store = getCabinStore();
  const r: MeterReading = { id: randomUUID(), organizationId: orgId, propertyId: input.propertyId, bookingId: input.bookingId, phase: input.phase, kwh: input.kwh, readAt: new Date().toISOString(), by: input.by, photo: null };
  await store.saveReading(r);
  return { reading: r, usage: input.bookingId ? await usageForBooking(orgId, input.bookingId) : null };
}

export async function usageForBooking(orgId: string, bookingId: string) {
  const store = getCabinStore();
  const booking = await source.getBooking(orgId, bookingId);
  if (!booking) return null;
  const readings = (await store.listReadings(orgId, booking.propertyId)).filter((r) => r.bookingId === bookingId);
  const start = readings.find((r) => r.phase === "inn");
  const end = readings.find((r) => r.phase === "ut");
  if (!start || !end) return null;
  const settings = await store.getSettings(orgId, booking.propertyId);
  return powerCost(settings, start.kwh, end.kwh, booking.nights);
}

export async function adjustWood(orgId: string, propertyId: string, delta: number, by: string, note = "") {
  const store = getCabinStore();
  const s = await store.getSettings(orgId, propertyId);
  const stock = Math.max(0, s.woodStock + Math.round(delta));
  await store.saveSettings({ ...s, woodStock: stock });
  await store.addWood({ id: randomUUID(), organizationId: orgId, propertyId, delta: Math.round(delta), stockAfter: stock, note, by, at: new Date().toISOString() });
  const task = await ensureWoodTask(orgId, { ...s, woodStock: stock });
  return { stock, task };
}

async function ensureWoodTask(orgId: string, s: CabinSettings): Promise<Task | null> {
  if (!s.enabled || s.woodStock > s.woodThreshold) return null;
  if (await hasOpenTask(orgId, (t) => t.propertyId === s.propertyId && t.type === "Påfyll" && /ved/i.test(t.title))) return null;
  const p = await source.getProperty(orgId, s.propertyId);
  return source.createTask(orgId, {
    title: "Fyll på vedlageret",
    type: "Påfyll",
    propertyId: s.propertyId,
    assignee: s.plowAssignee || p?.cleaner || "",
    due: addDays(source.today(), 2),
    status: "todo",
    priority: "normal",
    checklist: [{ label: `Lageret er nede i ${s.woodStock} sekker (grense ${s.woodThreshold})`, done: false }, { label: "Bestill eller hent ved", done: false }],
    autoCreated: true,
  });
}

// ---------------------------------------------------------------------------
// Brøyting og frostvakt (cron, f.eks. hver morgen kl. 06)
// ---------------------------------------------------------------------------

export interface CheckResult {
  propertyId: string;
  snowCm: number | null;
  minTemp: number | null;
  created: { type: string; title: string; taskId: string }[];
  error?: string;
}

export async function runCabinChecks(orgId: string, now = new Date(), forecast: ForecastFn = getForecast): Promise<CheckResult[]> {
  const store = getCabinStore();
  const [settings, properties, bookings] = await Promise.all([
    store.listSettings(orgId),
    source.listProperties(orgId),
    source.listBookings(orgId, { from: now, to: new Date(now.getTime() + 10 * 86400000) }),
  ]);
  await reconcileOrders(orgId);
  const results: CheckResult[] = [];
  for (const s of settings.filter((x) => x.enabled)) {
    const p = properties.find((x) => x.id === s.propertyId);
    if (!p) continue;
    const r: CheckResult = { propertyId: p.id, snowCm: null, minTemp: null, created: [] };
    results.push(r);
    const wood = await ensureWoodTask(orgId, s);
    if (wood) r.created.push({ type: "ved", title: wood.title, taskId: wood.id });
    if (p.latitude === null || p.longitude === null) continue;
    let points: ForecastPoint[];
    try {
      points = await forecast(p.latitude, p.longitude);
    } catch (e) {
      r.error = (e as Error).message;
      continue;
    }
    const live = bookings.filter((b) => b.propertyId === p.id && (b.status === "bekreftet" || b.status === "innsjekket")).sort((a, b) => +a.checkIn - +b.checkIn);

    // Brøyting: snø fra nå til neste ankomst innen 3 døgn.
    const next = live.find((b) => {
      const a = arrival(b, p);
      return a > now && a.getTime() - now.getTime() <= 3 * 86400000;
    });
    if (next) {
      const arrive = arrival(next, p);
      const snow = snowCm(points, now, arrive);
      r.snowCm = snow;
      if (snow >= s.plowThresholdCm && !(await hasOpenTask(orgId, (t) => t.propertyId === p.id && t.type === "Brøyting" && t.bookingId === next.id))) {
        const t = await source.createTask(orgId, {
          title: `Brøyt før ankomst (${Math.round(snow)} cm meldt)`,
          type: "Brøyting",
          propertyId: p.id,
          bookingId: next.id,
          assignee: s.plowAssignee || p.cleaner,
          due: new Date(arrive.getTime() - 3 * 3600e3),
          status: "todo",
          priority: "høy",
          checklist: [
            { label: "Brøyt vei og parkering", done: false },
            { label: "Måk og strø trapp og inngang", done: false },
            { label: "Sjekk at taket ikke har farlig mye snø", done: false },
          ],
          autoCreated: true,
        });
        r.created.push({ type: "brøyting", title: t.title, taskId: t.id });
      }
    }

    // Frostvakt: tom hytte de neste 3 døgnene og meldt sterk kulde.
    const horizon = new Date(now.getTime() + 3 * 86400000);
    const occupied = live.some((b) => arrival(b, p) < horizon && zonedTime(isoDay(b.checkOut), p.checkOutTime, p.timezone) > now);
    const min = minTemp(points, now, horizon);
    r.minTemp = min;
    if (!occupied && frostRisk(s, min) && !(await hasOpenTask(orgId, (t) => t.propertyId === p.id && t.type === "Inspeksjon" && /frost/i.test(t.title)))) {
      const t = await source.createTask(orgId, {
        title: `Frostvakt: ${Math.round(min!)} °C meldt, hytta står tom`,
        type: "Inspeksjon",
        propertyId: p.id,
        assignee: s.plowAssignee || p.cleaner,
        due: addDays(source.today(), 1),
        status: "todo",
        priority: "høy",
        checklist: [
          { label: "Sjekk at grunnvarmen står på (minst 10 °C)", done: false },
          { label: s.waterType === "brønn" ? "Sjekk varmekabel på brønn og rør" : "Sjekk varmekabel på vannrør", done: false },
          { label: "Steng hovedkran hvis hytta skal stå tom lenge", done: false },
        ],
        autoCreated: true,
      });
      r.created.push({ type: "frost", title: t.title, taskId: t.id });
    }
  }
  return results;
}

// ---------------------------------------------------------------------------
// Oversikt for /app/hytte
// ---------------------------------------------------------------------------

export async function cabinOverview(orgId: string) {
  const store = getCabinStore();
  await reconcileOrders(orgId);
  const [properties, settings, addons, orders, readings, bookings] = await Promise.all([
    source.listProperties(orgId),
    store.listSettings(orgId),
    store.listAddons(orgId),
    store.listOrders(orgId),
    store.listReadings(orgId),
    source.listBookings(orgId, { from: source.today() }),
  ]);
  const cabins = await Promise.all(
    properties.map(async (p) => {
      const s = settings.find((x) => x.propertyId === p.id) ?? (await store.getSettings(orgId, p.id));
      const next = bookings.filter((b) => b.propertyId === p.id && b.status === "bekreftet").sort((a, b) => +a.checkIn - +b.checkIn)[0] ?? null;
      let weather: { snowCm: number | null; minTemp: number | null } | null = null;
      if (s.enabled && p.latitude !== null && p.longitude !== null) {
        try {
          const points = await getForecast(p.latitude, p.longitude);
          const now = new Date();
          const until = next ? arrival(next, p) : new Date(now.getTime() + 3 * 86400000);
          weather = { snowCm: snowCm(points, now, until > now ? until : new Date(now.getTime() + 3 * 86400000)), minTemp: minTemp(points, now, new Date(now.getTime() + 3 * 86400000)) };
        } catch {
          weather = null;
        }
      }
      return {
        property: { id: p.id, name: p.nickname || p.name, type: p.type, city: p.city, image: img(p.images[0], 400) || null, cleaner: p.cleaner },
        settings: s,
        nextArrival: next ? { id: next.id, code: next.code, at: arrival(next, p).toISOString(), shopLink: addonShopEnabled() ? addonShopLink(orgId, next.id, next.checkOut) : null } : null,
        weather,
        lastReading: readings.find((r) => r.propertyId === p.id) ?? null,
      };
    }),
  );
  return { cabins, addons, orders: orders.slice(0, 20), shopEnabled: addonShopEnabled() };
}
