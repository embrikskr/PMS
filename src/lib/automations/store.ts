import type { Automation, AutomationInput, AutomationRun } from "./types";

export interface MessageTemplate {
  id: string;
  name: string;
  subject?: string | null;
  body: string;
  language: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  to: string;
  via: "app" | "email" | "sms";
  createdAt: string;
  readAt?: string | null;
  bookingId?: string | null;
  propertyId?: string | null;
}

/** Lagring for automasjoner, kjørelogg, maler og varsler for én organisasjon. */
export interface AutomationStore {
  listAutomations(): Promise<Automation[]>;
  getAutomation(id: string): Promise<Automation | null>;
  saveAutomation(input: AutomationInput): Promise<Automation>;
  setEnabled(id: string, enabled: boolean): Promise<void>;
  deleteAutomation(id: string): Promise<void>;

  listRuns(opts?: { automationId?: string; limit?: number }): Promise<AutomationRun[]>;
  /** Hvilke av nøklene som allerede er kjørt. */
  doneKeys(keys: string[]): Promise<Set<string>>;
  recordRuns(runs: AutomationRun[]): Promise<void>;

  listTemplates(): Promise<MessageTemplate[]>;
  saveTemplate(t: Omit<MessageTemplate, "id" | "updatedAt"> & { id?: string }): Promise<MessageTemplate>;
  deleteTemplate(id: string): Promise<void>;

  listNotifications(limit?: number): Promise<AppNotification[]>;
}
