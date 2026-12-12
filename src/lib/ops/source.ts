/* eslint-disable @typescript-eslint/no-unused-vars -- orgId brukes når datalaget kobles inn */
/**
 * Adapter mot kjernedataene (eiendommer, bookinger, gjester, oppgaver, team).
 *
 * Smartlås, renholder-appen, ID-verifisering og hyttedrift leser kjernedata bare via denne filen.
 * I dag kommer de fra demodataene i src/lib/app/data.ts (oppgavene er muterbare i minnet).
 * Når datalaget (src/lib/data, getRepo/getServiceRepo) er på main, byttes implementasjonen her
 * og resten av modulene står urørt.
 */
import { addDays } from "date-fns";
import * as demo from "@/lib/app/data";
import type { Booking, Guest, Property, Task, TeamMember } from "@/lib/app/types";
import { isoDay } from "./time";

export const DEMO_ORG_ID = "00000000-0000-4000-8000-000000000001";

export interface OpsProperty extends Property {
  timezone: string;
  countryCode: "NO" | "SE" | "DK" | "FI";
  latitude: number | null;
  longitude: number | null;
}

/** Koordinater for demo-eiendommene (sentrum av stedet, godt nok for værvarsel). */
const DEMO_COORDS: Record<string, [number, number]> = {
  Balestrand: [61.2079, 6.5333],
  Bergen: [60.3913, 5.3221],
  Oslo: [59.9139, 10.7522],
  Trysil: [61.3148, 12.2652],
  Reine: [67.9324, 13.0889],
  Tromsø: [69.6492, 18.9553],
  Øyer: [61.2647, 10.4176],
  Stockholm: [59.3293, 18.0686],
};

const COUNTRY: Record<Property["country"], OpsProperty["countryCode"]> = { Norge: "NO", Sverige: "SE", Danmark: "DK" };

function toOps(p: Property): OpsProperty {
  const c = DEMO_COORDS[p.city];
  const countryCode = COUNTRY[p.country] ?? "NO";
  return {
    ...p,
    countryCode,
    timezone: countryCode === "SE" ? "Europe/Stockholm" : countryCode === "DK" ? "Europe/Copenhagen" : countryCode === "FI" ? "Europe/Helsinki" : "Europe/Oslo",
    latitude: c?.[0] ?? null,
    longitude: c?.[1] ?? null,
  };
}

interface MutableState {
  tasks: Task[];
  seq: number;
}
const g = globalThis as unknown as { __fjordlyOpsSource?: MutableState };
function state(): MutableState {
  if (!g.__fjordlyOpsSource) g.__fjordlyOpsSource = { tasks: demo.tasks.map((t) => ({ ...t, checklist: t.checklist.map((c) => ({ ...c })) })), seq: 1000 };
  return g.__fjordlyOpsSource;
}

export async function listProperties(_orgId: string): Promise<OpsProperty[]> {
  return demo.properties.map(toOps);
}

export async function getProperty(_orgId: string, id: string): Promise<OpsProperty | null> {
  const p = demo.properties.find((x) => x.id === id);
  return p ? toOps(p) : null;
}

export async function listBookings(_orgId: string, opts: { from?: Date; to?: Date; propertyId?: string } = {}): Promise<Booking[]> {
  return demo.bookings.filter(
    (b) =>
      (!opts.propertyId || b.propertyId === opts.propertyId) &&
      (!opts.from || b.checkOut >= opts.from) &&
      (!opts.to || b.checkIn <= opts.to),
  );
}

export async function getBooking(_orgId: string, id: string): Promise<Booking | null> {
  return demo.bookings.find((b) => b.id === id || b.code === id) ?? null;
}

export async function getGuest(_orgId: string, id: string): Promise<Guest | null> {
  return demo.guests.find((x) => x.id === id) ?? null;
}

export async function listTeam(_orgId: string): Promise<TeamMember[]> {
  return demo.team;
}

export async function listTasks(_orgId: string): Promise<Task[]> {
  return state().tasks;
}

export async function getTask(_orgId: string, id: string): Promise<Task | null> {
  return state().tasks.find((t) => t.id === id) ?? null;
}

export type TaskPatch = Partial<Pick<Task, "status" | "assignee" | "due" | "priority" | "checklist" | "title" | "cost">>;

export async function updateTask(_orgId: string, id: string, patch: TaskPatch): Promise<Task> {
  const t = state().tasks.find((x) => x.id === id);
  if (!t) throw new Error("Fant ikke oppgaven");
  Object.assign(t, patch);
  return t;
}

export async function createTask(_orgId: string, input: Omit<Task, "id">): Promise<Task> {
  const task: Task = { ...input, id: `t${++state().seq}` };
  state().tasks.push(task);
  return task;
}

/** Dagens dato i demodataene. */
export function today(): Date {
  return demo.today;
}

export const days = (n: number) => addDays(demo.today, n);
export { isoDay };
