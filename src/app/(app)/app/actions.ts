"use server";
/**
 * Server actions for dashboardet. Alle endringer går via getRepo() (Supabase
 * med RLS, eller demo-lageret) og frisker opp layoutens snapshot.
 */
import { revalidatePath } from "next/cache";
import { getRepo } from "@/lib/data";
import type { BookingPatch, CalendarDay, CreateBookingInput, GuestInput, PropertyInput, Quote, Task, TaskInput } from "@/lib/data";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

async function run<T>(fn: () => Promise<T>, refresh = true): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    if (refresh) revalidatePath("/app", "layout");
    return { ok: true, data };
  } catch (err) {
    // redirect() fra requireOrg må boble videre
    if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_")) throw err;
    console.error("[action]", err);
    return { ok: false, error: err instanceof Error ? err.message : "Noe gikk galt" };
  }
}

// Kalender og pris
export async function quoteAction(propertyId: string, checkIn: string, checkOut: string, guests?: number): Promise<ActionResult<Quote>> {
  return run(async () => (await getRepo()).quote(propertyId, checkIn, checkOut, guests), false);
}
export async function setCalendarAction(propertyId: string, dates: string[], patch: CalendarDay | null) {
  return run(async () => (await getRepo()).setCalendar(propertyId, dates, patch));
}

// Bookinger
export async function createBookingAction(input: CreateBookingInput) {
  return run(async () => {
    const r = await (await getRepo()).createBooking(input);
    return { id: r.id, code: r.code };
  });
}
export async function updateBookingAction(id: string, patch: BookingPatch) {
  return run(async () => {
    await (await getRepo()).updateBooking(id, patch);
  });
}
export async function cancelBookingAction(id: string, reason?: string) {
  return run(async () => {
    await (await getRepo()).cancelBooking(id, reason);
  });
}

// Gjester
export async function upsertGuestAction(input: GuestInput & { id?: string }) {
  return run(async () => (await (await getRepo()).upsertGuest(input)).id);
}

// Eiendommer
export async function createPropertyAction(input: PropertyInput) {
  return run(async () => (await (await getRepo()).createProperty(input)).id);
}
export async function updatePropertyAction(id: string, patch: Partial<PropertyInput>) {
  return run(async () => {
    await (await getRepo()).updateProperty(id, patch);
  });
}

// Innboks
export async function sendMessageAction(conversationId: string, text: string, aiGenerated = false) {
  return run(async () => (await getRepo()).sendMessage(conversationId, text, { aiGenerated }));
}
export async function markReadAction(conversationId: string) {
  return run(async () => (await getRepo()).markConversationRead(conversationId));
}
export async function setAutopilotAction(conversationId: string, on: boolean) {
  return run(async () => (await getRepo()).setAutopilot(conversationId, on));
}

// Oppgaver
export async function createTaskAction(input: TaskInput) {
  return run(async () => (await (await getRepo()).createTask(input)).id);
}
export async function updateTaskAction(id: string, patch: Partial<Pick<Task, "status" | "assignee" | "due" | "priority" | "checklist" | "title" | "cost">>) {
  return run(async () => {
    await (await getRepo()).updateTask(id, patch);
  });
}

// Anmeldelser
export async function respondToReviewAction(id: string, response: string) {
  return run(async () => {
    await (await getRepo()).respondToReview(id, response);
  });
}

// Organisasjon
export async function updateOrgSettingsAction(patch: Record<string, unknown>) {
  return run(async () => (await getRepo()).updateOrgSettings(patch));
}
