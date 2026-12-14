/** Demomodus uten Supabase: delt tilstand i serverprosessen, seedet med forhåndsmaler og historikk. */
import * as demo from "@/lib/app/data";
import { img } from "@/lib/app/data";
import { defaultGuidebook } from "@/lib/guidebook/defaults";
import { MemoryGuidebookStore } from "@/lib/guidebook/memory-store";
import type { Guidebook } from "@/lib/guidebook/types";
import { executeRun, planDue, skippedRun, type AutomationSink } from "./engine";
import { MemoryAutomationStore, newId, seedFromPresets } from "./memory-store";
import { contextFromApp, TASK_KIND_TO_APP, type AppData } from "./source";
import { DemoRepo } from "@/lib/data/demo";
import { DEMO_ORG_ID } from "@/lib/ops/source";
import type { AutomationContext, AutoProperty } from "./types";

export const DEMO_ORG = { id: DEMO_ORG_ID, name: "Northyhost Utleie", host: "Embrik", hostPhone: "+47 900 00 001" };

const EXTRA: Record<string, Partial<AutoProperty>> = {};
demo.properties.forEach((p) => {
  EXTRA[p.id] = {
    parkingInfo: p.type === "Leilighet" ? "Nærmeste parkeringshus ligger 300 meter unna (ca. 250 kr per døgn)." : "Gratis parkering for to biler ved hytta.",
  };
});

type DemoState = { automations: MemoryAutomationStore; guides: MemoryGuidebookStore; seededAt: string };
const g = globalThis as unknown as { __fjordlyAutomationDemo?: DemoState };

export function demoSiteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
}

export function demoContext(guides: Guidebook[], data?: AppData, org?: { timezone?: string | null; currency?: string | null }): AutomationContext {
  const urls = Object.fromEntries(guides.filter((x) => x.published).map((x) => [x.propertyId, `${demoSiteUrl()}/guide/${x.shareToken}`]));
  return contextFromApp(
    data ?? { properties: demo.properties, guests: demo.guests, bookings: demo.bookings, conversations: demo.conversations, tasks: demo.tasks },
    { orgId: DEMO_ORG.id, orgName: DEMO_ORG.name, hostName: DEMO_ORG.host, timezone: org?.timezone, currency: org?.currency, guidebookUrls: urls, extra: EXTRA },
  );
}

/** Demo-kontekst fra det felles datalaget (src/lib/data), så nye bookinger/meldinger i demoen fanges opp. */
export async function demoRepoContext(guides: Guidebook[]): Promise<AutomationContext> {
  const snap = await new DemoRepo().snapshot();
  return demoContext(guides, snap, snap.org);
}

const PRIORITY = { low: "lav", normal: "normal", high: "høy", urgent: "høy" } as const;

/** Sink som skriver til demo-datalaget: oppgaver dukker opp under Oppgaver, meldinger i Innboks. */
export function demoRepoSink(store: MemoryAutomationStore): AutomationSink {
  const repo = new DemoRepo();
  const log = demoSink(store);
  return {
    ...log,
    async sendMessage(m) {
      if (m.draft || !m.booking) return log.sendMessage(m);
      const convs = await repo.listConversations();
      const c = (m.conversationId && convs.find((x) => x.id === m.conversationId)) || convs.find((x) => x.bookingId === m.booking!.id);
      if (!c) return log.sendMessage(m);
      const sent = await repo.sendMessage(c.id, m.body, { templateId: m.templateId ?? undefined });
      await log.sendMessage(m);
      return { ref: sent.id };
    },
    async createTask(t) {
      const task = await repo.createTask({
        title: t.title,
        type: TASK_KIND_TO_APP[t.type],
        propertyId: t.propertyId,
        bookingId: t.bookingId,
        assignee: t.assignee ?? undefined,
        due: t.due,
        priority: PRIORITY[t.priority],
        checklist: t.checklist.map((label) => ({ label, done: false })),
        description: t.description,
      });
      await log.createTask(t);
      return { ref: task.id };
    },
  };
}

/** Sink som bare logger (demo). */
export function demoSink(store: MemoryAutomationStore): AutomationSink {
  return {
    async sendMessage(m) {
      store.outbox.push({ at: new Date().toISOString(), kind: m.draft ? "utkast" : m.medium, summary: `Til ${m.guest?.firstName ?? "gjest"} · ${m.property?.name ?? ""}`, body: m.body });
      return { ref: newId("msg_") };
    },
    async createTask(t) {
      store.outbox.push({ at: new Date().toISOString(), kind: "oppgave", summary: `${t.title} → ${t.assignee ?? "ikke tildelt"}` });
      return { ref: newId("task_") };
    },
    async notify(n) {
      const id = newId("n_");
      store.notifications.push({ id, title: n.title, body: n.body, to: n.to, via: n.via, createdAt: new Date().toISOString(), bookingId: n.bookingId, propertyId: n.propertyId });
      return { ref: id };
    },
    async addTag() {},
  };
}

function seedGuides(): MemoryGuidebookStore {
  const books: Guidebook[] = demo.properties.map((p, i) => {
    const extra = EXTRA[p.id];
    const base = defaultGuidebook(
      {
        id: p.id,
        name: p.name,
        city: p.city,
        region: p.region,
        checkInTime: p.checkInTime,
        checkOutTime: p.checkOutTime,
        lockType: p.lockType,
        amenities: p.amenities,
        image: img(p.images[0], 1600),
        wifiName: "Northyhost-Gjest",
        wifiPassword: "fjord2026",
        parkingInfo: extra.parkingInfo,
      },
      { name: DEMO_ORG.host, phone: DEMO_ORG.hostPhone },
    );
    return {
      ...base,
      id: `gb_${p.id}`,
      published: i < 5,
      shareToken: `demo-${p.nickname.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      viewCount: 20 + ((i * 37) % 140),
      updatedAt: new Date().toISOString(),
    };
  });
  return new MemoryGuidebookStore(books);
}

export async function getDemoState(): Promise<DemoState> {
  if (g.__fjordlyAutomationDemo) return g.__fjordlyAutomationDemo;
  const now = new Date();
  const since = new Date(now.getTime() - 14 * 86_400_000).toISOString();
  const seed = seedFromPresets(since);
  const automations = new MemoryAutomationStore(seed);
  const guides = seedGuides();
  const state: DemoState = { automations, guides, seededAt: now.toISOString() };
  g.__fjordlyAutomationDemo = state;

  // Historikk: «kjør» de siste 14 dagene slik at loggen og tellerne ser levende ut.
  const ctx = await demoRepoContext(guides.books);
  const plan = planDue(seed.automations, ctx, { now, lookbackMs: 14 * 86_400_000 });
  const sink = demoSink(automations);
  const runs = [];
  for (const run of plan.due) runs.push(await executeRun(run, ctx, sink, { now: run.dueAt, newId: () => newId("r_") }));
  for (const s of plan.skipped.slice(0, 15)) runs.push(skippedRun(s, s.run.dueAt, newId("r_")));
  await automations.recordRuns(runs);
  automations.outbox = [];
  return state;
}
