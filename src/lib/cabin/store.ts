/**
 * Lagring for hyttedrift. Speiler cabin_settings, addons, addon_orders, meter_readings og wood_log
 * i supabase/migrations/20261212140000_ops.sql. I minnet til datalaget er koblet inn.
 */
import { randomUUID } from "node:crypto";
import { DEMO_ORG_ID } from "@/lib/ops/source";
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

export type CabinStore = MemoryCabinStore;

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
  p1: { plowAssignee: "Ole Haugen", waterType: "helår", powerBilling: "inkludert", woodStock: 6 },
  p4: { plowAssignee: "Ole Haugen", plowThresholdCm: 8, waterType: "helår", powerBilling: "etter_forbruk", kwhPrice: 1.6, includedKwhPerNight: 25, woodStock: 2, woodThreshold: 3 },
  p5: { plowAssignee: "Sofia Berg", waterType: "helår", frostAlertC: -10, woodStock: 8 },
  p6: { plowAssignee: "Ole Haugen", plowThresholdCm: 15, waterType: "helår", powerBilling: "etter_forbruk", kwhPrice: 1.2, includedKwhPerNight: 40, woodStock: 12 },
  p7: { plowAssignee: "Ole Haugen", waterType: "sommervann", powerBilling: "etter_forbruk", kwhPrice: 1.45, includedKwhPerNight: 30, woodStock: 4 },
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

const g = globalThis as unknown as { __fjordlyCabinStore?: MemoryCabinStore };
export function getCabinStore(): CabinStore {
  if (!g.__fjordlyCabinStore) {
    g.__fjordlyCabinStore = new MemoryCabinStore();
    seed(g.__fjordlyCabinStore);
  }
  return g.__fjordlyCabinStore;
}
export function resetCabinStore() {
  g.__fjordlyCabinStore = undefined;
}
