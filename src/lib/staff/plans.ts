/**
 * Lagring for sjekklistemaler (per rom, med bildekrav) og fast vedlikehold som gjentar seg.
 * Supabase (service-rollen, alltid filtrert på organisasjon) når det er satt opp, ellers i minnet.
 * Tabellene ligger i supabase/migrations/20261214150000_cleaning_plans.sql.
 */
import { randomUUID } from "node:crypto";
import type { TaskType } from "@/lib/app/types";
import { DEMO_ORG_ID } from "@/lib/ops/source";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export interface TemplateItem {
  label: string;
  /** Vaskeren må ta bilde av punktet før det kan krysses av. */
  photo: boolean;
}

export interface TemplateRoom {
  name: string;
  items: TemplateItem[];
}

export interface ChecklistTemplate {
  id: string;
  organizationId: string;
  name: string;
  taskType: TaskType;
  /** Tom liste = alle eiendommer. En mal for én bestemt eiendom vinner over en felles mal. */
  propertyIds: string[];
  rooms: TemplateRoom[];
  createdAt: string;
  updatedAt: string;
}

export type IntervalUnit = "uke" | "måned" | "år";

export interface MaintenancePlan {
  id: string;
  organizationId: string;
  title: string;
  taskType: TaskType;
  /** Tom liste = alle eiendommer. */
  propertyIds: string[];
  every: number;
  unit: IntervalUnit;
  /** Første frist (ISO-dag). Neste frist regnes fra denne. */
  startOn: string;
  /** Oppgaven lages så mange dager før fristen. */
  leadDays: number;
  assignee: string;
  checklist: TemplateItem[];
  active: boolean;
  /** Siste frist det er laget oppgave for, per eiendom (ISO-dag). */
  lastDue: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface PlansStore {
  listTemplates(orgId: string): Promise<ChecklistTemplate[]>;
  getTemplate(orgId: string, id: string): Promise<ChecklistTemplate | null>;
  saveTemplate(t: ChecklistTemplate): Promise<ChecklistTemplate>;
  deleteTemplate(orgId: string, id: string): Promise<void>;

  listMaintenance(orgId: string): Promise<MaintenancePlan[]>;
  getMaintenance(orgId: string, id: string): Promise<MaintenancePlan | null>;
  saveMaintenance(p: MaintenancePlan): Promise<MaintenancePlan>;
  deleteMaintenance(orgId: string, id: string): Promise<void>;
}

// ---------------------------------------------------------------------------
// Minne (demo og tester)
// ---------------------------------------------------------------------------

class MemoryPlansStore implements PlansStore {
  templates = new Map<string, ChecklistTemplate>();
  plans = new Map<string, MaintenancePlan>();

  async listTemplates(orgId: string) {
    return [...this.templates.values()].filter((t) => t.organizationId === orgId).sort((a, b) => a.name.localeCompare(b.name, "nb"));
  }
  async getTemplate(orgId: string, id: string) {
    const t = this.templates.get(id);
    return t && t.organizationId === orgId ? structuredClone(t) : null;
  }
  async saveTemplate(t: ChecklistTemplate) {
    this.templates.set(t.id, structuredClone(t));
    return t;
  }
  async deleteTemplate(orgId: string, id: string) {
    if (this.templates.get(id)?.organizationId === orgId) this.templates.delete(id);
  }
  async listMaintenance(orgId: string) {
    return [...this.plans.values()].filter((p) => p.organizationId === orgId).map((p) => structuredClone(p)).sort((a, b) => a.title.localeCompare(b.title, "nb"));
  }
  async getMaintenance(orgId: string, id: string) {
    const p = this.plans.get(id);
    return p && p.organizationId === orgId ? structuredClone(p) : null;
  }
  async saveMaintenance(p: MaintenancePlan) {
    this.plans.set(p.id, structuredClone(p));
    return p;
  }
  async deleteMaintenance(orgId: string, id: string) {
    if (this.plans.get(id)?.organizationId === orgId) this.plans.delete(id);
  }
}

/** Demo: en felles utvask-mal med rom og bildekrav, en egen mal for hytta, og tre faste vedlikeholdsjobber. */
function seed(store: MemoryPlansStore) {
  if (isSupabaseConfigured || process.env.FJORDLY_DEMO_DATA === "off") return;
  const now = new Date().toISOString();
  const day = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const tpl = (id: string, name: string, propertyIds: string[], rooms: TemplateRoom[]): ChecklistTemplate => ({ id, organizationId: DEMO_ORG_ID, name, taskType: "Vask", propertyIds, rooms, createdAt: now, updatedAt: now });
  const i = (label: string, photo = false): TemplateItem => ({ label, photo });
  store.templates.set(
    "demo-tpl-standard",
    tpl("demo-tpl-standard", "Standard utvask", [], [
      { name: "Soverom", items: [i("Skift sengetøy", true), i("Tørk støv på nattbord og hyller"), i("Sjekk under sengene for glemte ting")] },
      { name: "Bad", items: [i("Vask dusj, toalett og vask", true), i("Legg fram rene håndklær"), i("Fyll på toalettpapir og såpe")] },
      { name: "Kjøkken", items: [i("Tøm og vask kjøleskap"), i("Vask benk, komfyr og vask", true), i("Start eller tøm oppvaskmaskin"), i("Fyll på kaffe og te")] },
      { name: "Stue", items: [i("Støvsug og vask gulv"), i("Rett puter og pledd", true)] },
      { name: "Til slutt", items: [i("Tøm søppel og kildesorter"), i("Lås og sjekk vinduer"), i("Bilde av inngangspartiet", true)] },
    ]),
  );
  store.templates.set(
    "demo-tpl-hytte",
    tpl("demo-tpl-hytte", "Hytte med badstue", ["p4"], [
      { name: "Soverom", items: [i("Skift sengetøy", true), i("Luft rommene")] },
      { name: "Bad og badstue", items: [i("Vask bad", true), i("Vask badstuebenker"), i("Sjekk at badstuovnen er av", true)] },
      { name: "Kjøkken", items: [i("Vask kjøkken", true), i("Fyll på kaffe og fyrstikker")] },
      { name: "Ute", items: [i("Bær inn ved til peisen"), i("Måk eller strø trappa om vinteren"), i("Bilde av terrassen", true)] },
    ]),
  );
  const plan = (id: string, title: string, every: number, unit: IntervalUnit, startOn: string, checklist: TemplateItem[], propertyIds: string[] = [], type: TaskType = "Vedlikehold"): MaintenancePlan => ({
    id,
    organizationId: DEMO_ORG_ID,
    title,
    taskType: type,
    propertyIds,
    every,
    unit,
    startOn,
    leadDays: 14,
    assignee: "Ahmed Saleh",
    checklist,
    active: true,
    lastDue: {},
    createdAt: now,
    updatedAt: now,
  });
  store.plans.set("demo-mp-pipe", plan("demo-mp-pipe", "Sjekk pipe og ildsted", 1, "år", day(10), [i("Se etter sprekker i pipa", true), i("Sjekk at feieluken er tett"), i("Tøm askebeholder")], ["p1", "p4"]));
  store.plans.set("demo-mp-roeyk", plan("demo-mp-roeyk", "Test røykvarslere", 3, "måned", day(40), [i("Test alle røykvarslere"), i("Bytt batteri ved behov"), i("Sjekk brannslukker (trykkmåler)", true)], [], "Inspeksjon"));
  store.plans.set("demo-mp-filter", plan("demo-mp-filter", "Bytt filter i ventilasjon og varmepumpe", 6, "måned", day(75), [i("Bytt ventilasjonsfilter", true), i("Støvsug filter i varmepumpe")]));
}

// ---------------------------------------------------------------------------
// Supabase
// ---------------------------------------------------------------------------

// Tabellene er nyere enn de genererte typene (src/types/database.ts), derfor løst typet klient.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;
type Row = Record<string, unknown>;

const s = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const arr = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);

function check<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}

const toTemplate = (r: Row): ChecklistTemplate => ({
  id: s(r.id),
  organizationId: s(r.organization_id),
  name: s(r.name),
  taskType: s(r.task_type) as TaskType,
  propertyIds: arr(r.property_ids),
  rooms: Array.isArray(r.rooms) ? (r.rooms as TemplateRoom[]) : [],
  createdAt: s(r.created_at),
  updatedAt: s(r.updated_at),
});

const toPlan = (r: Row): MaintenancePlan => ({
  id: s(r.id),
  organizationId: s(r.organization_id),
  title: s(r.title),
  taskType: s(r.task_type) as TaskType,
  propertyIds: arr(r.property_ids),
  every: Number(r.every) || 1,
  unit: (["uke", "måned", "år"].includes(s(r.unit)) ? s(r.unit) : "måned") as IntervalUnit,
  startOn: s(r.start_on).slice(0, 10),
  leadDays: Number(r.lead_days) || 0,
  assignee: s(r.assignee) || "Ikke tildelt",
  checklist: Array.isArray(r.checklist) ? (r.checklist as TemplateItem[]) : [],
  active: Boolean(r.active),
  lastDue: r.last_due && typeof r.last_due === "object" ? (r.last_due as Record<string, string>) : {},
  createdAt: s(r.created_at),
  updatedAt: s(r.updated_at),
});

class SupabasePlansStore implements PlansStore {
  private client: Db | null = null;

  private async db(): Promise<Db> {
    if (!this.client) {
      const { createAdminClient } = await import("@/lib/supabase/server");
      this.client = createAdminClient();
    }
    return this.client;
  }

  async listTemplates(orgId: string) {
    const db = await this.db();
    return (check<Row[] | null>(await db.from("checklist_templates").select("*").eq("organization_id", orgId).order("name"), "Kunne ikke hente sjekklister") ?? []).map(toTemplate);
  }
  async getTemplate(orgId: string, id: string) {
    const db = await this.db();
    const r = check<Row | null>(await db.from("checklist_templates").select("*").eq("organization_id", orgId).eq("id", id).maybeSingle(), "Kunne ikke hente sjekkliste");
    return r ? toTemplate(r) : null;
  }
  async saveTemplate(t: ChecklistTemplate) {
    const db = await this.db();
    const r = check<Row>(
      await db
        .from("checklist_templates")
        .upsert({ id: t.id, organization_id: t.organizationId, name: t.name, task_type: t.taskType, property_ids: t.propertyIds, rooms: t.rooms, created_at: t.createdAt, updated_at: t.updatedAt })
        .select("*")
        .single(),
      "Kunne ikke lagre sjekkliste",
    );
    return toTemplate(r);
  }
  async deleteTemplate(orgId: string, id: string) {
    const db = await this.db();
    check(await db.from("checklist_templates").delete().eq("organization_id", orgId).eq("id", id), "Kunne ikke slette sjekkliste");
  }

  async listMaintenance(orgId: string) {
    const db = await this.db();
    return (check<Row[] | null>(await db.from("maintenance_plans").select("*").eq("organization_id", orgId).order("title"), "Kunne ikke hente vedlikehold") ?? []).map(toPlan);
  }
  async getMaintenance(orgId: string, id: string) {
    const db = await this.db();
    const r = check<Row | null>(await db.from("maintenance_plans").select("*").eq("organization_id", orgId).eq("id", id).maybeSingle(), "Kunne ikke hente vedlikehold");
    return r ? toPlan(r) : null;
  }
  async saveMaintenance(p: MaintenancePlan) {
    const db = await this.db();
    const r = check<Row>(
      await db
        .from("maintenance_plans")
        .upsert({
          id: p.id,
          organization_id: p.organizationId,
          title: p.title,
          task_type: p.taskType,
          property_ids: p.propertyIds,
          every: p.every,
          unit: p.unit,
          start_on: p.startOn,
          lead_days: p.leadDays,
          assignee: p.assignee === "Ikke tildelt" ? null : p.assignee,
          checklist: p.checklist,
          active: p.active,
          last_due: p.lastDue,
          created_at: p.createdAt,
          updated_at: p.updatedAt,
        })
        .select("*")
        .single(),
      "Kunne ikke lagre vedlikehold",
    );
    return toPlan(r);
  }
  async deleteMaintenance(orgId: string, id: string) {
    const db = await this.db();
    check(await db.from("maintenance_plans").delete().eq("organization_id", orgId).eq("id", id), "Kunne ikke slette vedlikehold");
  }
}

const g = globalThis as unknown as { __fjordlyPlansStore?: PlansStore };

export function getPlansStore(): PlansStore {
  if (!g.__fjordlyPlansStore) {
    if (isSupabaseConfigured) g.__fjordlyPlansStore = new SupabasePlansStore();
    else {
      const m = new MemoryPlansStore();
      seed(m);
      g.__fjordlyPlansStore = m;
    }
  }
  return g.__fjordlyPlansStore;
}

/** Kun for tester. `empty` = uten demodata. */
export function resetPlansStore(empty = false) {
  g.__fjordlyPlansStore = empty ? new MemoryPlansStore() : undefined;
}

export const newPlanId = () => randomUUID();
