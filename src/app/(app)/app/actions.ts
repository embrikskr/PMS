"use server";
/**
 * Server actions for dashboardet. Alle endringer går via getRepo() (Supabase
 * med RLS, eller demo-lageret) og frisker opp layoutens snapshot.
 */
import { revalidatePath } from "next/cache";
import { getRepo } from "@/lib/data";
import type { BookingPatch, CalendarDay, CreateBookingInput, GuestInput, Invitation, OrgPatch, OrgRoleId, PropertyInput, Quote, Task, TaskInput } from "@/lib/data";
import { getCurrentOrg, requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { isSupabaseConfigured, siteUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { canEditProperties, canManageTeam, isOrgRole, ROLE_LABEL } from "@/lib/data/team";
import { cleanOrgPatch, cleanPropertyInput, cleanSettingsPatch } from "@/lib/data/validate";
import { emailLayout, escapeHtml, sendEmail } from "@/lib/email";
import { reportError } from "@/lib/observability";
import { company } from "@/lib/company";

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

/** Rollen til innlogget bruker i aktiv organisasjon. Demo: eier. */
async function currentRole(): Promise<string> {
  if (!isSupabaseConfigured) return "owner";
  return (await getCurrentOrg())?.role ?? "";
}
async function requireRole(allowed: (role: string) => boolean, message: string) {
  if (!allowed(await currentRole())) throw new Error(message);
}
const NO_PROPERTY_ACCESS = "Du har ikke tilgang til å endre eiendommer. Spør en eier eller administrator.";
const NO_ADMIN_ACCESS = "Bare eier og administrator kan gjøre dette.";
const NO_SETTINGS_ACCESS = "Bare eier og administrator kan endre innstillingene.";

/** Pris og minimum netter er prisstyring (leder). Stenge/åpne og notat kan alle som kan endre bookinger. */
function calendarPermission(patch: CalendarDay | null) {
  return patch === null || patch.price !== undefined || patch.minStay !== undefined ? ("pricing.manage" as const) : ("bookings.write" as const);
}

// Kalender og pris
export async function quoteAction(propertyId: string, checkIn: string, checkOut: string, guests?: number): Promise<ActionResult<Quote>> {
  return run(async () => {
    await requirePermission("calendar.view");
    return (await getRepo()).quote(propertyId, checkIn, checkOut, guests);
  }, false);
}
export async function setCalendarAction(propertyId: string, dates: string[], patch: CalendarDay | null) {
  return run(async () => {
    await requirePermission(calendarPermission(patch));
    await (await getRepo()).setCalendar(propertyId, dates, patch);
  });
}

// Bookinger
export async function createBookingAction(input: CreateBookingInput) {
  return run(async () => {
    await requirePermission("bookings.write");
    const r = await (await getRepo()).createBooking(input);
    return { id: r.id, code: r.code };
  });
}
export async function updateBookingAction(id: string, patch: BookingPatch) {
  return run(async () => {
    await requirePermission("bookings.write");
    await (await getRepo()).updateBooking(id, patch);
  });
}
export async function cancelBookingAction(id: string, reason?: string) {
  return run(async () => {
    await requirePermission("bookings.write");
    await (await getRepo()).cancelBooking(id, reason);
  });
}

// Gjester
export async function upsertGuestAction(input: GuestInput & { id?: string }) {
  return run(async () => {
    await requirePermission("bookings.write");
    return (await (await getRepo()).upsertGuest(input)).id;
  });
}

// Eiendommer
export async function createPropertyAction(input: PropertyInput) {
  return run(async () => {
    await requireRole(canEditProperties, NO_PROPERTY_ACCESS);
    const clean = cleanPropertyInput(input, { requireName: true }) as PropertyInput;
    return (await (await getRepo()).createProperty(clean)).id;
  });
}
export async function updatePropertyAction(id: string, patch: Partial<PropertyInput>) {
  return run(async () => {
    await requireRole(canEditProperties, NO_PROPERTY_ACCESS);
    await (await getRepo()).updateProperty(id, cleanPropertyInput(patch));
  });
}
/** Arkiverer eiendommen. Stoppes hvis den har kommende opphold. */
export async function archivePropertyAction(id: string) {
  return run(async () => {
    await requireRole(canManageTeam, NO_ADMIN_ACCESS);
    await (await getRepo()).archiveProperty(id);
  });
}

// Innboks
export async function sendMessageAction(conversationId: string, text: string, aiGenerated = false) {
  return run(async () => {
    await requirePermission("inbox.view");
    return (await getRepo()).sendMessage(conversationId, text, { aiGenerated });
  });
}
export async function markReadAction(conversationId: string) {
  return run(async () => {
    await requirePermission("inbox.view");
    await (await getRepo()).markConversationRead(conversationId);
  });
}
export async function setAutopilotAction(conversationId: string, on: boolean) {
  return run(async () => {
    await requirePermission("inbox.view");
    await (await getRepo()).setAutopilot(conversationId, on);
  });
}

// Oppgaver
export async function createTaskAction(input: TaskInput) {
  return run(async () => {
    await requirePermission("tasks.manage");
    // autoCreated settes bare av systemet (automasjoner), aldri fra dashbordet.
    const { autoCreated: _ignored, ...clean } = input;
    void _ignored;
    return (await (await getRepo()).createTask(clean)).id;
  });
}
export async function updateTaskAction(id: string, patch: Partial<Pick<Task, "status" | "assignee" | "due" | "priority" | "checklist" | "title" | "cost">>) {
  return run(async () => {
    const role = await currentRole();
    if (!can(role, "tasks.manage")) {
      // Vasker: bare status og sjekkliste. At oppgaven er tildelt vedkommende håndheves av databasen (RLS).
      if (!can(role, "tasks.updateOwn")) throw new Error("Du har ikke tilgang til dette.");
      const allowed: Partial<Pick<Task, "status" | "checklist">> = {};
      if (patch.status !== undefined) allowed.status = patch.status;
      if (patch.checklist !== undefined) allowed.checklist = patch.checklist;
      if (Object.keys(patch).some((k) => k !== "status" && k !== "checklist" && patch[k as keyof typeof patch] !== undefined)) throw new Error("Du kan bare endre status og sjekkliste på oppgavene dine.");
      await (await getRepo()).updateTask(id, allowed);
      return;
    }
    await (await getRepo()).updateTask(id, patch);
  });
}

// Anmeldelser
export async function respondToReviewAction(id: string, response: string) {
  return run(async () => {
    await requirePermission("reviews.view");
    await (await getRepo()).respondToReview(id, response);
  });
}

// Organisasjon
export async function updateOrgSettingsAction(patch: Record<string, unknown>) {
  return run(async () => {
    // Samme regel som databasen (RLS): bare eier og administrator. Datalaget gir feil hvis ingen rad ble endret.
    await requirePermission("settings.manage", NO_SETTINGS_ACCESS);
    await (await getRepo()).updateOrgSettings(cleanSettingsPatch(patch));
  });
}

/** Navn, kontaktinfo, land, valuta, språk, tidssone og standard inn-/utsjekk for organisasjonen. */
export async function updateOrgAction(patch: OrgPatch) {
  return run(async () => {
    await requireRole(canManageTeam, NO_ADMIN_ACCESS);
    await (await getRepo()).updateOrg(cleanOrgPatch(patch));
  });
}

// Profil
export async function updateProfileAction(patch: { name?: string; phone?: string }) {
  return run(async () => {
    const name = patch.name?.trim();
    if (name !== undefined && (name.length < 2 || name.length > 120)) throw new Error("Skriv inn navnet ditt.");
    const phone = patch.phone?.trim();
    if (phone && !/^\+?[0-9 ()-]{5,30}$/.test(phone)) throw new Error("Telefonnummeret ser ikke riktig ut.");
    await (await getRepo()).updateProfile({ name, phone });
  });
}
/** Bytter passord for innlogget bruker. Bare når innlogging (Supabase) er satt opp. */
export async function changePasswordAction(current: string, next: string) {
  return run(async () => {
    if (!isSupabaseConfigured) throw new Error("Passordbytte er ikke tilgjengelig i demo.");
    if (next.length < 8) throw new Error("Det nye passordet må ha minst 8 tegn.");
    if (next === current) throw new Error("Det nye passordet må være forskjellig fra det gamle.");
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    const email = data.user?.email;
    if (!email) throw new Error("Du er ikke logget inn.");
    const check = await supabase.auth.signInWithPassword({ email, password: current });
    if (check.error) throw new Error("Nåværende passord er feil.");
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) throw new Error("Kunne ikke bytte passord. Prøv igjen om litt.");
  }, false);
}

// Team
async function sendInvitationEmail(inv: Invitation): Promise<{ sent: boolean; demo: boolean }> {
  const repo = await getRepo();
  const snap = await repo.snapshot();
  const link = `${siteUrl()}/invitasjon/${inv.token}`;
  const role = ROLE_LABEL[inv.roleId];
  const inviter = snap.user.name || "En kollega";
  const text = `${inviter} har invitert deg til ${snap.org.name} i ${company.product} som ${role.toLowerCase()}.\n\nGodta invitasjonen her:\n${link}\n\nLenken gjelder i 7 dager. Bruk denne e-postadressen når du logger inn eller oppretter konto.`;
  const html = emailLayout(
    `<p>${escapeHtml(inviter)} har invitert deg til <strong>${escapeHtml(snap.org.name)}</strong> i ${escapeHtml(company.product)} som ${escapeHtml(role.toLowerCase())}.</p>` +
      `<p><a href="${escapeHtml(link)}">Godta invitasjonen</a></p>` +
      `<p>Lenken gjelder i 7 dager. Bruk denne e-postadressen når du logger inn eller oppretter konto.</p>`,
    { title: `Invitasjon til ${snap.org.name}` },
  );
  const r = await sendEmail({ to: inv.email, subject: `Du er invitert til ${snap.org.name}`, text, html, fromName: snap.org.name, tag: "team-invitation" });
  if (!r.ok) await reportError(new Error(r.error ?? "Invitasjons-e-post feilet"), { area: "email", tag: "team-invitation" });
  return { sent: r.ok, demo: !!r.demo };
}

export type InviteResult = { id: string; emailSent: boolean; demo: boolean; link: string };

export async function inviteMemberAction(email: string, role: OrgRoleId): Promise<ActionResult<InviteResult>> {
  return run(async () => {
    await requireRole(canManageTeam, NO_ADMIN_ACCESS);
    if (!isOrgRole(role)) throw new Error("Ukjent rolle.");
    const inv = await (await getRepo()).createInvitation(email, role);
    const mail = await sendInvitationEmail(inv);
    return { id: inv.id, emailSent: mail.sent, demo: mail.demo, link: `${siteUrl()}/invitasjon/${inv.token}` };
  });
}
export async function resendInvitationAction(id: string): Promise<ActionResult<InviteResult>> {
  return run(async () => {
    await requireRole(canManageTeam, NO_ADMIN_ACCESS);
    const inv = await (await getRepo()).renewInvitation(id);
    const mail = await sendInvitationEmail(inv);
    return { id: inv.id, emailSent: mail.sent, demo: mail.demo, link: `${siteUrl()}/invitasjon/${inv.token}` };
  });
}
export async function revokeInvitationAction(id: string) {
  return run(async () => {
    await requireRole(canManageTeam, NO_ADMIN_ACCESS);
    await (await getRepo()).revokeInvitation(id);
  });
}
export async function updateMemberRoleAction(userId: string, role: OrgRoleId) {
  return run(async () => {
    await requireRole(canManageTeam, NO_ADMIN_ACCESS);
    if (!isOrgRole(role)) throw new Error("Ukjent rolle.");
    await (await getRepo()).updateMemberRole(userId, role);
  });
}
export async function removeMemberAction(userId: string) {
  return run(async () => {
    await requireRole(canManageTeam, NO_ADMIN_ACCESS);
    await (await getRepo()).removeMember(userId);
  });
}

/** Kalles fra error.tsx: melder klientfeil i dashbordet til feilvarslingen. Ingen persondata. */
export async function reportClientErrorAction(info: { message: string; digest?: string; path?: string }) {
  await reportError(new Error(String(info.message).slice(0, 500)), { area: "other", source: "dashboard", digest: info.digest?.slice(0, 80), path: info.path?.split("?")[0].slice(0, 200) });
}
