// Tilgangsregler for app-laget. Ren logikk uten avhengigheter, så den kan brukes i middleware,
// serverkode og klientkomponenter. Databasen (RLS) er den egentlige sperren: dette styrer bare
// hva brukeren får åpne og se i menyen. Hold den i takt med supabase/migrations/*_roles_rls.sql.

export const ROLES = ["owner", "admin", "manager", "staff", "cleaner"] as const;
export type Role = (typeof ROLES)[number];

export type Permission =
  | "tasks.view" // egne oppgaver (vasker) eller alle (personale)
  | "tasks.updateOwn" // status, sjekkliste og bilder på tildelte oppgaver
  | "tasks.manage" // opprette, tildele, endre
  | "dashboard.view"
  | "calendar.view"
  | "bookings.view"
  | "bookings.write"
  | "guests.view"
  | "inbox.view"
  | "reviews.view"
  | "properties.view"
  | "properties.manage"
  | "cabin.view"
  | "guidebook.view"
  | "ai.use"
  | "payments.view"
  | "payments.manage"
  | "finance.view" // økonomi, fakturaer, rapporter, innsikt, eieroppgjør
  | "owners.manage"
  | "pricing.manage"
  | "channels.manage"
  | "website.manage"
  | "automations.manage"
  | "locks.manage"
  | "integrations.manage"
  | "settings.manage" // organisasjonsinnstillinger
  | "team.manage"
  | "billing.manage"; // abonnement

const CLEANER: Permission[] = ["tasks.view", "tasks.updateOwn"];
const STAFF: Permission[] = [
  ...CLEANER,
  "tasks.manage",
  "dashboard.view",
  "calendar.view",
  "bookings.view",
  "bookings.write",
  "guests.view",
  "inbox.view",
  "reviews.view",
  "properties.view",
  "cabin.view",
  "guidebook.view",
  "ai.use",
];
const MANAGER: Permission[] = [
  ...STAFF,
  "properties.manage",
  "payments.view",
  "payments.manage",
  "finance.view",
  "owners.manage",
  "pricing.manage",
  "channels.manage",
  "website.manage",
  "automations.manage",
  "locks.manage",
  "integrations.manage",
];
const ADMIN: Permission[] = [...MANAGER, "settings.manage", "team.manage", "billing.manage"];

const GRANTS: Record<Role, ReadonlySet<Permission>> = {
  owner: new Set(ADMIN),
  admin: new Set(ADMIN),
  manager: new Set(MANAGER),
  staff: new Set(STAFF),
  cleaner: new Set(CLEANER),
};

/** Tolker en rolle fra database/snapshot. Ukjent verdi gir null. */
export function parseRole(value: unknown): Role | null {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value) ? (value as Role) : null;
}

/** Ukjent eller manglende rolle behandles som den mest begrensede. */
function grantsFor(role: Role | string | null | undefined): ReadonlySet<Permission> {
  return GRANTS[parseRole(role) ?? "cleaner"];
}

export function can(role: Role | string | null | undefined, permission: Permission): boolean {
  return grantsFor(role).has(permission);
}

/** Roller som bare skal se oppgavene sine. */
export function isRestrictedRole(role: Role | string | null | undefined): boolean {
  return !can(role, "dashboard.view");
}

/** Hva hver seksjon under /app krever. Første ledd etter /app; "" er oversikten. */
const SECTION_PERMISSION: Record<string, Permission> = {
  "": "dashboard.view",
  oppgaver: "tasks.view",
  kalender: "calendar.view",
  bookinger: "bookings.view",
  innboks: "inbox.view",
  gjester: "guests.view",
  anmeldelser: "reviews.view",
  eiendommer: "properties.view",
  hytte: "cabin.view",
  guidebok: "guidebook.view",
  ai: "ai.use",
  smartlas: "locks.manage",
  "id-verifisering": "locks.manage",
  avtaler: "payments.view",
  betalinger: "payments.view",
  fakturaer: "finance.view",
  okonomi: "finance.view",
  innsikt: "finance.view",
  rapporter: "finance.view",
  regler: "finance.view",
  eiere: "owners.manage",
  prising: "pricing.manage",
  kanaler: "channels.manage",
  nettside: "website.manage",
  direktebooking: "website.manage",
  automatisering: "automations.manage",
  integrasjoner: "integrations.manage",
  innstillinger: "settings.manage",
  abonnement: "billing.manage",
};

/** Seksjoner som er nye og ikke står i tabellen krever leder, så begrensede roller aldri slipper inn ved en glipp. */
const DEFAULT_SECTION_PERMISSION: Permission = "properties.manage";

function normalize(pathname: string): string {
  const path = pathname.split(/[?#]/)[0].replace(/\/+$/, "");
  return path === "" ? "/" : path;
}

/** Tillatelsen en /app-rute krever, eller null for ruter utenfor /app. */
export function requiredPermission(pathname: string): Permission | null {
  const path = normalize(pathname);
  if (path !== "/app" && !path.startsWith("/app/")) return null;
  const section = path.split("/")[2] ?? "";
  return SECTION_PERMISSION[section] ?? DEFAULT_SECTION_PERMISSION;
}

/** Får rollen åpne denne ruten? Ruter utenfor /app (f.eks. /renhold) styres ikke her og gir true. */
export function allowedAppPath(role: Role | string | null | undefined, pathname: string): boolean {
  const needed = requiredPermission(pathname);
  return needed === null || can(role, needed);
}

/** Startsiden for rollen: dit vi sender brukeren når en rute ikke er lov. */
export function homePath(role: Role | string | null | undefined): string {
  return can(role, "dashboard.view") ? "/app" : "/app/oppgaver";
}

/** Menylenkene rollen skal se, i samme rekkefølge som de kom inn. */
export function visibleNav<T extends string | { href: string }>(role: Role | string | null | undefined, items: readonly T[]): T[] {
  return items.filter((item) => allowedAppPath(role, typeof item === "string" ? item : item.href));
}
