/** Demomodus: alt i minnet i serverprosessen (nullstilles ved omstart). */
import { PRESETS, STARTER_TEMPLATES } from "./presets";
import type { AppNotification, AutomationStore, MessageTemplate } from "./store";
import type { Automation, AutomationInput, AutomationRun } from "./types";

export function newId(prefix = "") {
  return prefix + (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2));
}

export class MemoryAutomationStore implements AutomationStore {
  automations: Automation[] = [];
  runs: AutomationRun[] = [];
  templates: MessageTemplate[] = [];
  notifications: AppNotification[] = [];
  outbox: { at: string; kind: string; summary: string; body?: string }[] = [];

  constructor(seed: { automations?: Automation[]; templates?: MessageTemplate[] } = {}) {
    this.automations = seed.automations ?? [];
    this.templates = seed.templates ?? [];
  }

  async listAutomations() {
    return [...this.automations].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  async getAutomation(id: string) {
    return this.automations.find((a) => a.id === id) ?? null;
  }
  async saveAutomation(input: AutomationInput) {
    const now = new Date().toISOString();
    const existing = input.id ? this.automations.find((a) => a.id === input.id) : undefined;
    if (existing) {
      const wasOff = !existing.enabled && input.enabled;
      Object.assign(existing, input, { updatedAt: now, activeSince: wasOff ? now : existing.activeSince });
      return existing;
    }
    const a: Automation = { ...input, id: newId("a_"), runCount: 0, lastRunAt: null, createdAt: now, updatedAt: now, activeSince: now };
    this.automations.push(a);
    return a;
  }
  async setEnabled(id: string, enabled: boolean) {
    const a = this.automations.find((x) => x.id === id);
    if (!a) return;
    if (enabled && !a.enabled) a.activeSince = new Date().toISOString();
    a.enabled = enabled;
    a.updatedAt = new Date().toISOString();
  }
  async deleteAutomation(id: string) {
    this.automations = this.automations.filter((a) => a.id !== id);
  }
  async listRuns(opts: { automationId?: string; limit?: number } = {}) {
    return this.runs
      .filter((r) => !opts.automationId || r.automationId === opts.automationId)
      .sort((a, b) => b.dueAt.localeCompare(a.dueAt))
      .slice(0, opts.limit ?? 100);
  }
  async doneKeys(keys: string[]) {
    const all = new Set(this.runs.map((r) => r.dedupeKey));
    return new Set(keys.filter((k) => all.has(k)));
  }
  async recordRuns(runs: AutomationRun[]) {
    const existing = new Set(this.runs.map((r) => r.dedupeKey));
    for (const r of runs) {
      if (existing.has(r.dedupeKey)) continue;
      existing.add(r.dedupeKey);
      this.runs.push(r);
      if (r.status === "success") {
        const a = this.automations.find((x) => x.id === r.automationId);
        if (a) {
          a.runCount += 1;
          if (!a.lastRunAt || r.executedAt > a.lastRunAt) a.lastRunAt = r.executedAt;
        }
      }
    }
  }
  async listTemplates() {
    return [...this.templates].sort((a, b) => a.name.localeCompare(b.name, "nb"));
  }
  async saveTemplate(t: Omit<MessageTemplate, "id" | "updatedAt"> & { id?: string }) {
    const now = new Date().toISOString();
    const existing = t.id ? this.templates.find((x) => x.id === t.id) : undefined;
    if (existing) {
      Object.assign(existing, t, { updatedAt: now });
      return existing;
    }
    const row: MessageTemplate = { ...t, id: newId("t_"), updatedAt: now };
    this.templates.push(row);
    return row;
  }
  async deleteTemplate(id: string) {
    this.templates = this.templates.filter((t) => t.id !== id);
  }
  async listNotifications(limit = 50) {
    return [...this.notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
  }
}

export function seedFromPresets(createdAt: string): { automations: Automation[]; templates: MessageTemplate[] } {
  const automations = PRESETS.map((p, i): Automation => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { blurb, enabledByDefault, ...rest } = p;
    return {
      ...rest,
      id: `demo-${p.preset}`,
      enabled: enabledByDefault,
      runCount: 0,
      lastRunAt: null,
      createdAt: new Date(new Date(createdAt).getTime() + i * 1000).toISOString(),
      updatedAt: createdAt,
      activeSince: createdAt,
    };
  });
  const templates = STARTER_TEMPLATES.map((t, i): MessageTemplate => ({
    id: `demo-tpl-${i + 1}`,
    name: t.name,
    subject: t.subject ?? null,
    body: t.body,
    language: "nb",
    updatedAt: createdAt,
  }));
  return { automations, templates };
}
