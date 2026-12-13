/**
 * Adapter mot kjernedataene (eiendommer, bookinger, gjester, oppgaver, team).
 *
 * Smartlås, renholder-appen, ID-verifisering og hyttedrift leser kjernedata bare via denne filen.
 * Kjernedata kommer fra datalaget (getServiceRepo): Supabase når det er satt opp, ellers DemoRepo.
 * Organisasjonen er alltid sjekket før kallet (innlogging, signert lenke eller cron).
 */
import { addDays, startOfDay } from "date-fns";
import * as demo from "@/lib/app/data";
import type { Booking, Guest, Property, Task, TeamMember } from "@/lib/app/types";
import { getServiceRepo, isDemoMode } from "@/lib/data";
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
  København: [55.6761, 12.5683],
};

const COUNTRY: Record<Property["country"], OpsProperty["countryCode"]> = { Norge: "NO", Sverige: "SE", Danmark: "DK", Finland: "FI" };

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

const repo = (orgId: string) => getServiceRepo(orgId);

export async function listProperties(orgId: string): Promise<OpsProperty[]> {
  return (await repo(orgId).listProperties()).map(toOps);
}

export async function getProperty(orgId: string, id: string): Promise<OpsProperty | null> {
  const p = await repo(orgId).getProperty(id);
  return p ? toOps(p) : null;
}

export async function listBookings(orgId: string, opts: { from?: Date; to?: Date; propertyId?: string } = {}): Promise<Booking[]> {
  // Filtrerer også her: bookinger som overlapper perioden (repoene tolker from/to litt ulikt).
  return (await repo(orgId).listBookings(opts)).filter(
    (b) =>
      (!opts.propertyId || b.propertyId === opts.propertyId) &&
      (!opts.from || new Date(b.checkOut) >= opts.from) &&
      (!opts.to || new Date(b.checkIn) <= opts.to),
  );
}

export async function getBooking(orgId: string, id: string): Promise<Booking | null> {
  const r = repo(orgId);
  const byId = await r.getBooking(id).catch(() => null);
  if (byId) return byId;
  return (await r.listBookings()).find((b) => b.code === id) ?? null;
}

export async function getGuest(orgId: string, id: string): Promise<Guest | null> {
  return (await repo(orgId).listGuests()).find((x) => x.id === id) ?? null;
}

export async function listTeam(orgId: string): Promise<TeamMember[]> {
  if (isDemoMode) return demo.team;
  return (await repo(orgId).snapshot()).team;
}

export async function listTasks(orgId: string): Promise<Task[]> {
  return repo(orgId).listTasks();
}

export async function getTask(orgId: string, id: string): Promise<Task | null> {
  return (await listTasks(orgId)).find((t) => t.id === id) ?? null;
}

export type TaskPatch = Partial<Pick<Task, "status" | "assignee" | "due" | "priority" | "checklist" | "title" | "cost">>;

export async function updateTask(orgId: string, id: string, patch: TaskPatch): Promise<Task> {
  return repo(orgId).updateTask(id, patch);
}

export async function createTask(orgId: string, input: Omit<Task, "id" | "status"> & { status?: Task["status"] }): Promise<Task> {
  const rest = { ...input };
  delete rest.status;
  return repo(orgId).createTask(rest);
}

/** Dagens dato (midnatt). Demo: datoen demodataene er bygget rundt. */
export function today(): Date {
  return isDemoMode ? demo.today : startOfDay(new Date());
}

export const days = (n: number) => addDays(today(), n);
export { isoDay };
