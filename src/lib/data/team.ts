/**
 * Roller og regler for team (delt av demo- og Supabase-repoet, og av UI).
 * Ren logikk uten server-avhengigheter.
 */
import type { Invitation, OrgRoleId, TeamMember } from "@/lib/app/types";

export const ROLE_LABEL: Record<OrgRoleId, string> = {
  owner: "Eier",
  admin: "Administrator",
  manager: "Driftsleder",
  staff: "Medarbeider",
  cleaner: "Vasker",
};

/** Én linje om hva hver rolle ser. Hold den i takt med src/lib/permissions.ts (testet i team.test.ts). */
export const ROLE_TEXT: Record<OrgRoleId, string> = {
  owner: "Full tilgang, også innstillinger, team og abonnement. Bare en eier kan gi eller ta bort eierrollen.",
  admin: "Full tilgang, også innstillinger, team og abonnement. Kan ikke endre hvem som er eier.",
  manager: "Kan endre eiendommer, priser, kanaler og automatisering, og ser betalinger og økonomi. Ikke innstillinger, team eller abonnement.",
  staff: "Jobber med kalender, bookinger, gjester, innboks og oppgaver. Ser ikke betalinger, økonomi eller priser, og kan ikke endre eiendommer.",
  cleaner: "Ser bare oppgavene sine og kan oppdatere status og sjekkliste. Ingen tilgang til bookinger, gjester eller økonomi.",
};

export const ROLE_ORDER: OrgRoleId[] = ["owner", "admin", "manager", "staff", "cleaner"];

/** Roller som kan velges når man inviterer (eier settes ved å endre rolle etterpå). */
export const INVITE_ROLES: OrgRoleId[] = ["admin", "manager", "staff", "cleaner"];

export const isOrgRole = (v: unknown): v is OrgRoleId => typeof v === "string" && (ROLE_ORDER as string[]).includes(v);

export const canManageTeam = (role: string | null | undefined) => role === "owner" || role === "admin";
export const canEditProperties = (role: string | null | undefined) => role === "owner" || role === "admin" || role === "manager";

export const INVITE_DAYS = 7;

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) && email.trim().length <= 254;
}

type Actor = { id: string; role: string };

/** Kaster med norsk feilmelding hvis invitasjonen ikke er lov. */
export function assertCanInvite(actor: Actor, email: string, role: OrgRoleId, members: TeamMember[], invitations: Pick<Invitation, "email" | "expired">[]) {
  if (!canManageTeam(actor.role)) throw new Error("Bare eier og administrator kan invitere.");
  if (!isValidEmail(email)) throw new Error("Skriv inn en gyldig e-postadresse.");
  if (!INVITE_ROLES.includes(role)) throw new Error("Velg en rolle for den du inviterer.");
  const e = normalizeEmail(email);
  if (members.some((m) => m.email && normalizeEmail(m.email) === e)) throw new Error("Denne personen er allerede med i teamet.");
  if (invitations.some((i) => normalizeEmail(i.email) === e)) throw new Error("Det finnes allerede en invitasjon til denne adressen. Send den på nytt eller trekk den tilbake.");
}

const owners = (members: TeamMember[]) => members.filter((m) => m.roleId === "owner");

export function assertCanChangeRole(actor: Actor, targetId: string, role: OrgRoleId, members: TeamMember[]) {
  if (!canManageTeam(actor.role)) throw new Error("Bare eier og administrator kan endre roller.");
  if (!isOrgRole(role)) throw new Error("Ukjent rolle.");
  const target = members.find((m) => m.id === targetId);
  if (!target) throw new Error("Fant ikke teammedlemmet.");
  if (target.roleId === role) return;
  if ((role === "owner" || target.roleId === "owner") && actor.role !== "owner") throw new Error("Bare en eier kan gi eller ta bort eierrollen.");
  if (target.roleId === "owner" && owners(members).length <= 1) throw new Error("Teamet må ha minst én eier. Gjør en annen til eier først.");
}

export function assertCanRemove(actor: Actor, targetId: string, members: TeamMember[]) {
  if (!canManageTeam(actor.role)) throw new Error("Bare eier og administrator kan fjerne teammedlemmer.");
  const target = members.find((m) => m.id === targetId);
  if (!target) throw new Error("Fant ikke teammedlemmet.");
  if (target.roleId === "owner") {
    if (actor.role !== "owner") throw new Error("Bare en eier kan fjerne en eier.");
    if (owners(members).length <= 1) throw new Error("Du kan ikke fjerne den eneste eieren. Gjør en annen til eier først.");
  }
}
