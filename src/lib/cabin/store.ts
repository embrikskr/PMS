/**
 * Lagring for hyttedrift. Speiler cabin_settings, addons, addon_orders, meter_readings og wood_log
 * i supabase/migrations/20261212140000_ops.sql. Supabase (service-rollen, alltid filtrert på
 * organisasjon) når det er satt opp, ellers i minnet med demodata.
 */
import { randomUUID } from "node:crypto";
import { DEMO_ORG_ID } from "@/lib/ops/source";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { DEFAULT_CABIN, type Addon, type AddonOrder, type CabinSettings, type MeterReading, type WoodLog } from "./types";

class MemoryCabinStore {
  settings = new Map<string, CabinSettings>(); // key org:property
  addons = new Map<string, Addon>();
  orders = new Map<string, AddonOrder>();
  readings = new Map<string, MeterReading>();
  wood: WoodLog[] = [];

  async getSettings(orgId: string, propertyId: string): Promise<CabinSettings> {
    return this.settings.get(`${orgId}:${propertyId}`) ?? { organizationId: orgId, propertyId, ...DEFAULT_CABIN, enabled: false };
  }
  async listSettings(orgId: string) {
    return [...this.settings.values()].filter((s) => s.organizationId === orgId);
  }
  async saveSettings(s: CabinSettings) {
    this.settings.set(`${s.organizationId}:${s.propertyId}`, s);
    return s;
  }
  async listAddons(orgId: string) {
    return [...this.addons.values()].filter((a) => a.organizationId === orgId);
  }
  async saveAddon(a: Addon) {
    this.addons.set(a.id, a);
    return a;
  }
  async deleteAddon(orgId: string, id: string) {
    if (this.addons.get(id)?.organizationId === orgId) this.addons.delete(id);
  }
  async listOrders(orgId: string, bookingId?: string) {
    return [...this.orders.values()].filter((o) => o.organizationId === orgId && (!bookingId || o.bookingId === bookingId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  async getOrder(id: string) {
    return this.orders.get(id) ?? null;
  }
  async saveOrder(o: AddonOrder) {
    this.orders.set(o.id, o);
    return o;
  }
  async listReadings(orgId: string, propertyId?: string) {
    return [...this.readings.values()].filter((r) => r.organizationId === orgId && (!propertyId || r.propertyId === propertyId)).sort((a, b) => b.readAt.localeCompare(a.readAt));
  }
  async saveReading(r: MeterReading) {
    this.readings.set(r.id, r);
    return r;
  }
  async listWood(orgId: string, propertyId?: string) {
    return this.wood.filter((w) => w.organizationId === orgId && (!propertyId || w.propertyId === propertyId)).sort((a, b) => b.at.localeCompare(a.at));
  }
  async addWood(w: WoodLog) {
    this.wood.push(w);
    return w;
  }
}

export type CabinStore = Pick<
  MemoryCabinStore,
  "getSettings" | "listSettings" | "saveSettings" | "listAddons" | "saveAddon" | "deleteAddon" | "listOrders" | "getOrder" | "saveOrder" | "listReadings" | "saveReading" | "listWood" | "addWood"
>;

// Løst typet klient: holder oss til tabellene i migrasjonen uten å være avhengig av genererte typer.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;
type Row = Record<string, unknown>;

function ok<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}
const str = (v: unknown) => (v == null ? "" : String(v));
const strOrNull = (v: unknown) => (v == null ? null : String(v));

const toSettings = (r: Row): CabinSettings => ({
  organizationId: str(r.organization_id),
  propertyId: str(r.property_id),
  enabled: Boolean(r.enabled),
  plowAssignee: str(r.plow_assignee),
  plowThresholdCm: Number(r.plow_threshold_cm),
  waterType: str(r.water_type) as CabinSettings["waterType"],
  frostAlertC: Number(r.frost_alert_c),
  powerBilling: str(r.power_billing) as CabinSettings["powerBilling"],
  kwhPrice: Number(r.kwh_price),
  includedKwhPerNight: Number(r.included_kwh_per_night),
  woodStock: Number(r.wood_stock),
  woodThreshold: Number(r.wood_threshold),
  woodPerStay: Number(r.wood_per_stay),
  notes: str(r.notes),
});

const toAddon = (r: Row): Addon => ({
  id: str(r.id),
  organizationId: str(r.organization_id),
  propertyIds: Array.isArray(r.property_ids) ? (r.property_ids as string[]) : null,
  name: str(r.name),
  description: str(r.description),
  price: Number(r.price),
  unit: str(r.unit) as Addon["unit"],
  vatKind: str(r.vat_kind) as Addon["vatKind"],
  task: (r.task && typeof r.task === "object" ? r.task : null) as Addon["task"],
  orderDeadlineHours: Number(r.order_deadline_hours),
  icon: str(r.icon) as Addon["icon"],
  active: Boolean(r.active),
});

const toOrder = (r: Row): AddonOrder => ({
  id: str(r.id),
  organizationId: str(r.organization_id),
  bookingId: str(r.booking_id),
  propertyId: str(r.property_id),
  items: (Array.isArray(r.items) ? r.items : []) as AddonOrder["items"],
  total: Number(r.total),
  status: str(r.status) as AddonOrder["status"],
  paymentId: strOrNull(r.payment_id),
  taskIds: Array.isArray(r.task_ids) ? (r.task_ids as string[]) : [],
  createdAt: new Date(str(r.created_at)).toISOString(),
});

const toReading = (r: Row): MeterReading => ({
  id: str(r.id),
  organizationId: str(r.organization_id),
  propertyId: str(r.property_id),
  bookingId: strOrNull(r.booking_id),
  phase: r.phase === "inn" ? "inn" : "ut",
  kwh: Number(r.kwh),
  readAt: new Date(str(r.read_at)).toISOString(),
  by: str(r.read_by),
  photo: strOrNull(r.photo_path),
});

class SupabaseCabinStore implements CabinStore {
  private client: Db | null = null;
  private async db(): Promise<Db> {
    if (!this.client) {
      const { createAdminClient } = await import("@/lib/supabase/server");
      this.client = createAdminClient();
    }
    return this.client;
  }

  async getSettings(orgId: string, propertyId: string): Promise<CabinSettings> {
    const db = await this.db();
    const r = ok<Row | null>(await db.from("cabin_settings").select("*").eq("organization_id", orgId).eq("property_id", propertyId).maybeSingle(), "Kunne ikke hente hytteinnstillinger");
    // Ikke slått på før verten gjør det selv, og uten oppdiktet vedlager.
    return r ? toSettings(r) : { organizationId: orgId, propertyId, ...DEFAULT_CABIN, woodStock: 0, enabled: false };
  }
  async listSettings(orgId: string) {
    const db = await this.db();
    return (ok<Row[] | null>(await db.from("cabin_settings").select("*").eq("organization_id", orgId), "Kunne ikke hente hytteinnstillinger") ?? []).map(toSettings);
  }
  async saveSettings(s: CabinSettings) {
    const db = await this.db();
    ok(
      await db.from("cabin_settings").upsert({
        property_id: s.propertyId,
        organization_id: s.organizationId,
        enabled: s.enabled,
        plow_assignee: s.plowAssignee,
        plow_threshold_cm: s.plowThresholdCm,
        water_type: s.waterType,
        frost_alert_c: s.frostAlertC,
        power_billing: s.powerBilling,
        kwh_price: s.kwhPrice,
        included_kwh_per_night: s.includedKwhPerNight,
        wood_stock: s.woodStock,
        wood_threshold: s.woodThreshold,
        wood_per_stay: s.woodPerStay,
        notes: s.notes,
        updated_at: new Date().toISOString(),
      }),
      "Kunne ikke lagre hytteinnstillinger",
    );
    return s;
  }
  async listAddons(orgId: string) {
    const db = await this.db();
    return (ok<Row[] | null>(await db.from("addons").select("*").eq("organization_id", orgId).order("created_at"), "Kunne ikke hente tillegg") ?? []).map(toAddon);
  }
  async saveAddon(a: Addon) {
    const db = await this.db();
    ok(
      await db.from("addons").upsert({
        id: a.id,
        organization_id: a.organizationId,
        property_ids: a.propertyIds,
        name: a.name,
        description: a.description,
        price: a.price,
        unit: a.unit,
        vat_kind: a.vatKind,
        task: a.task,
        order_deadline_hours: a.orderDeadlineHours,
        icon: a.icon,
        active: a.active,
      }),
      "Kunne ikke lagre tillegget",
    );
    return a;
  }
  async deleteAddon(orgId: string, id: string) {
    const db = await this.db();
    ok(await db.from("addons").delete().eq("organization_id", orgId).eq("id", id), "Kunne ikke slette tillegget");
  }
  async listOrders(orgId: string, bookingId?: string) {
    const db = await this.db();
    let q = db.from("addon_orders").select("*").eq("organization_id", orgId).order("created_at", { ascending: false }).limit(2000);
    if (bookingId) q = q.eq("booking_id", bookingId);
    return (ok<Row[] | null>(await q, "Kunne ikke hente bestillinger") ?? []).map(toOrder);
  }
  async getOrder(id: string) {
    const db = await this.db();
    const r = ok<Row | null>(await db.from("addon_orders").select("*").eq("id", id).maybeSingle(), "Kunne ikke hente bestillingen");
    return r ? toOrder(r) : null;
  }
  async saveOrder(o: AddonOrder) {
    const db = await this.db();
    ok(
      await db.from("addon_orders").upsert({
        id: o.id,
        organization_id: o.organizationId,
        booking_id: o.bookingId,
        property_id: o.propertyId,
        items: o.items,
        total: o.total,
        status: o.status,
        payment_id: o.paymentId,
        task_ids: o.taskIds,
        created_at: o.createdAt,
      }),
      "Kunne ikke lagre bestillingen",
    );
    return o;
  }
  async listReadings(orgId: string, propertyId?: string) {
    const db = await this.db();
    let q = db.from("meter_readings").select("*").eq("organization_id", orgId).order("read_at", { ascending: false }).limit(2000);
    if (propertyId) q = q.eq("property_id", propertyId);
    return (ok<Row[] | null>(await q, "Kunne ikke hente målerstander") ?? []).map(toReading);
  }
  async saveReading(r: MeterReading) {
    const db = await this.db();
    ok(
      await db.from("meter_readings").upsert({ id: r.id, organization_id: r.organizationId, property_id: r.propertyId, booking_id: r.bookingId, phase: r.phase, kwh: r.kwh, read_at: r.readAt, read_by: r.by, photo_path: r.photo }),
      "Kunne ikke lagre målerstanden",
    );
    return r;
  }
  async listWood(orgId: string, propertyId?: string) {
    const db = await this.db();
    let q = db.from("wood_log").select("*").eq("organization_id", orgId).order("at", { ascending: false }).limit(1000);
    if (propertyId) q = q.eq("property_id", propertyId);
    return (ok<Row[] | null>(await q, "Kunne ikke hente vedlogg") ?? []).map(
      (r): WoodLog => ({ id: str(r.id), organizationId: str(r.organization_id), propertyId: str(r.property_id), delta: Number(r.delta), stockAfter: Number(r.stock_after), note: str(r.note), by: str(r.by_name), at: new Date(str(r.at)).toISOString() }),
    );
  }
  async addWood(w: WoodLog) {
    const db = await this.db();
    ok(await db.from("wood_log").insert({ id: w.id, organization_id: w.organizationId, property_id: w.propertyId, delta: w.delta, stock_after: w.stockAfter, note: w.note, by_name: w.by, at: w.at }), "Kunne ikke lagre vedlogg");
    return w;
  }
}

const DEMO_ADDONS: Omit<Addon, "id" | "organizationId">[] = [
  { propertyIds: null, name: "Sengetøy og håndklær", description: "Ferdig oppredde senger og to håndklær per person.", price: 250, unit: "per_person", vatKind: "mandatory_fee", task: { type: "Påfyll", title: "Legg fram sengetøy", hoursBeforeArrival: 24 }, orderDeadlineHours: 48, icon: "bed", active: true },
  { propertyIds: null, name: "Ekstra ved", description: "En sekk tørr bjørkeved (ca. 40 liter) til peis og badstue.", price: 150, unit: "per_stk", vatKind: "extra_service", task: { type: "Påfyll", title: "Sett fram ekstra ved", hoursBeforeArrival: 24 }, orderDeadlineHours: 24, icon: "flame", active: true },
  { propertyIds: ["p1", "p4", "p6", "p7"], name: "Vedfyrt badestamp", description: "Vi fyrer opp stampen slik at den er varm (ca. 38 °C) når dere kommer.", price: 1200, unit: "per_stk", vatKind: "extra_service", task: { type: "Påfyll", title: "Fyr opp badestamp", hoursBeforeArrival: 4 }, orderDeadlineHours: 24, icon: "bath", active: true },
  { propertyIds: null, name: "Sluttvask", description: "Vi vasker hytta etter dere, så dere slipper å bruke siste morgen på det.", price: 1500, unit: "per_opphold", vatKind: "mandatory_fee", task: null, orderDeadlineHours: 24, icon: "sparkles", active: true },
  { propertyIds: null, name: "Sen utsjekk (kl. 14)", description: "Bli noen timer ekstra på avreisedagen, hvis ingen kommer samme dag.", price: 400, unit: "per_opphold", vatKind: "mandatory_fee", task: null, orderDeadlineHours: 24, icon: "clock", active: true },
  { propertyIds: null, name: "Hund", description: "Ta med hunden. Inkluderer ekstra vask av møbler og gulv.", price: 350, unit: "per_opphold", vatKind: "mandatory_fee", task: null, orderDeadlineHours: 0, icon: "dog", active: true },
  { propertyIds: ["p1", "p5"], name: "Leie av kajakk", description: "To-manns kajakk med vester, per døgn.", price: 450, unit: "per_natt", vatKind: "extra_service", task: { type: "Innsjekk", title: "Gjør klar kajakk og vester", hoursBeforeArrival: 12 }, orderDeadlineHours: 24, icon: "sailboat", active: true },
];

const DEMO_CABINS: Record<string, Partial<CabinSettings>> = {
  p1: { plowAssignee: "Ahmed Saleh", waterType: "helår", powerBilling: "inkludert", woodStock: 6 },
  p4: { plowAssignee: "Ahmed Saleh", plowThresholdCm: 8, waterType: "helår", powerBilling: "etter_forbruk", kwhPrice: 1.6, includedKwhPerNight: 25, woodStock: 2, woodThreshold: 3 },
  p5: { plowAssignee: "Sophie Klein", waterType: "helår", frostAlertC: -10, woodStock: 8 },
  p6: { plowAssignee: "Ahmed Saleh", plowThresholdCm: 15, waterType: "helår", powerBilling: "etter_forbruk", kwhPrice: 1.2, includedKwhPerNight: 40, woodStock: 12 },
  p7: { plowAssignee: "Ahmed Saleh", waterType: "sommervann", powerBilling: "etter_forbruk", kwhPrice: 1.45, includedKwhPerNight: 30, woodStock: 4 },
};

function seed(s: MemoryCabinStore) {
  if (process.env.FJORDLY_DEMO_DATA === "off") return;
  for (const a of DEMO_ADDONS) {
    const id = randomUUID();
    s.addons.set(id, { ...a, id, organizationId: DEMO_ORG_ID });
  }
  for (const [propertyId, over] of Object.entries(DEMO_CABINS)) {
    s.settings.set(`${DEMO_ORG_ID}:${propertyId}`, { organizationId: DEMO_ORG_ID, propertyId, ...DEFAULT_CABIN, ...over, enabled: true });
  }
}

const g = globalThis as unknown as { __fjordlyCabinStore?: CabinStore };
export function getCabinStore(): CabinStore {
  if (!g.__fjordlyCabinStore) {
    if (isSupabaseConfigured) g.__fjordlyCabinStore = new SupabaseCabinStore();
    else {
      // Demotillegg og demohytter finnes bare uten database.
      const m = new MemoryCabinStore();
      seed(m);
      g.__fjordlyCabinStore = m;
    }
  }
  return g.__fjordlyCabinStore;
}
export function resetCabinStore() {
  g.__fjordlyCabinStore = undefined;
}
