/**
 * Automasjoner: trigger → betingelser → handlinger.
 *
 * Modellen er bevisst uavhengig av både demodata og databasen. Motoren jobber på
 * AutoBooking/AutoGuest/AutoProperty, og adaptere (demo / Supabase) oversetter inn og ut.
 */

export type ChannelId = "airbnb" | "booking" | "vrbo" | "expedia" | "google" | "direct" | "other";

// ---------------------------------------------------------------------------
// Trigger
// ---------------------------------------------------------------------------

/** Hendelser som skjer én gang (fanges opp når de har skjedd). */
export type EventTriggerType =
  | "booking_created" // ny bekreftet booking
  | "booking_cancelled"
  | "inquiry_received" // forespørsel / ubekreftet booking
  | "message_received" // innkommende gjestemelding
  | "task_completed"; // oppgave markert som ferdig (f.eks. vask)

/** Hendelser knyttet til et tidspunkt i oppholdet, med forskyvning. */
export type TimeTriggerType = "check_in" | "check_out";

export type TriggerType = EventTriggerType | TimeTriggerType;

export interface Trigger {
  type: TriggerType;
  /**
   * Kun for check_in/check_out: antall dager før (negativ) eller etter (positiv).
   * 0 = samme dag. For hendelser: forsinkelse i minutter (offsetMinutes) i stedet.
   */
  offsetDays?: number;
  /** Kun for check_in/check_out: klokkeslett «HH:MM» i eiendommens tidssone. Tomt = inn-/utsjekktid. */
  at?: string | null;
  /** Kun for hendelser: vent så mange minutter før handlingene kjøres. */
  delayMinutes?: number;
}

// ---------------------------------------------------------------------------
// Betingelser
// ---------------------------------------------------------------------------

export type ConditionField =
  | "channel"
  | "property"
  | "nights"
  | "guests"
  | "guest_language"
  | "guest_country"
  | "returning_guest"
  | "total"
  | "balance_due"
  | "lead_time_days" // dager mellom booking og innsjekk
  | "gap_after_days" // ledige netter etter utsjekk (for sen utsjekk)
  | "gap_before_days" // ledige netter før innsjekk (for tidlig innsjekk)
  | "message_contains"
  | "task_type";

export type ConditionOp = "is" | "is_not" | "in" | "not_in" | "gte" | "lte" | "contains" | "is_true" | "is_false";

export interface Condition {
  field: ConditionField;
  op: ConditionOp;
  value?: string | number | boolean | string[] | null;
}

// ---------------------------------------------------------------------------
// Handlinger
// ---------------------------------------------------------------------------

export type MessageMedium = "channel" | "email" | "sms";

export interface SendMessageAction {
  type: "send_message";
  /** Mal med variabler, f.eks. «Hei {{guest.first_name}}». */
  body: string;
  subject?: string;
  /** channel = i kanalens meldingstråd (Airbnb/Booking), ellers e-post/SMS. */
  medium: MessageMedium;
  /** La AI tilpasse og oversette teksten til gjestens språk før sending. */
  aiPersonalize?: boolean;
  /** Legg meldingen som utkast i innboksen i stedet for å sende. */
  requireApproval?: boolean;
  /** Referanse til en lagret mal (valgfri, body er sannheten). */
  templateId?: string | null;
}

export type TaskKind = "cleaning" | "maintenance" | "inspection" | "check_in" | "check_out" | "laundry" | "restock" | "other";

export interface CreateTaskAction {
  type: "create_task";
  taskType: TaskKind;
  title: string;
  description?: string;
  /** Navn på person/firma, eller «property_cleaner» for eiendommens faste renholder. */
  assignee?: string | null;
  /** Frist relativt til: */
  dueRelativeTo: "check_in" | "check_out" | "trigger";
  dueOffsetHours?: number;
  priority?: "low" | "normal" | "high" | "urgent";
  checklist?: string[];
}

export interface NotifyAction {
  type: "notify";
  /** Rolle eller navn: «owner», «manager», «cleaner», «property_owner» eller et navn. */
  to: string;
  via: "app" | "email" | "sms";
  message: string;
}

export interface AddTagAction {
  type: "add_tag";
  target: "guest" | "booking";
  tag: string;
}

export type Action = SendMessageAction | CreateTaskAction | NotifyAction | AddTagAction;
export type ActionType = Action["type"];

// ---------------------------------------------------------------------------
// Automasjon
// ---------------------------------------------------------------------------

export interface Automation {
  id: string;
  name: string;
  description?: string | null;
  enabled: boolean;
  trigger: Trigger;
  conditions: Condition[];
  actions: Action[];
  /** null/tom = alle eiendommer. */
  propertyIds?: string[] | null;
  /** Automasjonen fyrer bare for hendelser etter dette tidspunktet (ingen bakoverkjøring). */
  activeSince: string;
  runCount: number;
  lastRunAt?: string | null;
  createdAt: string;
  updatedAt: string;
  /** Kjent forhåndsmal den ble laget fra (for ikon/visning). */
  preset?: string | null;
}

export type AutomationInput = Omit<Automation, "id" | "runCount" | "lastRunAt" | "createdAt" | "updatedAt" | "activeSince"> & {
  id?: string;
};

// ---------------------------------------------------------------------------
// Kontekst (data motoren ser)
// ---------------------------------------------------------------------------

export interface AutoGuest {
  id: string;
  firstName: string;
  lastName?: string;
  email?: string | null;
  phone?: string | null;
  language: string; // ISO 639-1
  country?: string | null;
  stays: number; // tidligere fullførte opphold, inkl. dette
  tags?: string[];
}

export interface AutoProperty {
  id: string;
  name: string;
  city?: string | null;
  address?: string | null;
  timezone: string;
  checkInTime: string; // HH:MM
  checkOutTime: string;
  wifiName?: string | null;
  wifiPassword?: string | null;
  accessInstructions?: string | null;
  parkingInfo?: string | null;
  doorCode?: string | null;
  cleaner?: string | null;
  owner?: string | null;
  guidebookUrl?: string | null;
}

export type AutoBookingStatus = "inquiry" | "pending" | "confirmed" | "checked_in" | "checked_out" | "cancelled" | "no_show";

export interface AutoBooking {
  id: string;
  code: string;
  propertyId: string;
  guestId?: string | null;
  channel: ChannelId;
  status: AutoBookingStatus;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD
  nights: number;
  adults: number;
  children: number;
  total: number;
  paid: number;
  currency: string;
  bookedAt: string; // ISO
  cancelledAt?: string | null;
}

export interface AutoMessage {
  id: string;
  bookingId?: string | null;
  conversationId?: string | null;
  body: string;
  receivedAt: string;
}

export interface AutoTask {
  id: string;
  bookingId?: string | null;
  propertyId?: string | null;
  type: TaskKind;
  title: string;
  completedAt: string;
}

/** Alt motoren trenger for én organisasjon. */
export interface AutomationContext {
  orgId: string;
  orgName: string;
  hostName: string;
  bookings: AutoBooking[];
  guests: AutoGuest[];
  properties: AutoProperty[];
  /** Innkommende meldinger siden forrige kjøring (for message_received). */
  messages: AutoMessage[];
  /** Ferdige oppgaver siden forrige kjøring (for task_completed). */
  completedTasks: AutoTask[];
}

// ---------------------------------------------------------------------------
// Kjøringer
// ---------------------------------------------------------------------------

export type RunStatus = "success" | "skipped" | "failed" | "dry_run";

export interface ActionResult {
  type: ActionType;
  ok: boolean;
  detail: string;
  /** f.eks. id på opprettet melding/oppgave. */
  ref?: string | null;
}

export interface AutomationRun {
  id: string;
  automationId: string;
  automationName: string;
  bookingId?: string | null;
  /** Unik nøkkel som hindrer at samme hendelse kjøres to ganger. */
  dedupeKey: string;
  status: RunStatus;
  dueAt: string;
  executedAt: string;
  reason?: string | null;
  results: ActionResult[];
}

/** En planlagt utførelse (før den er kjørt). */
export interface PlannedRun {
  automation: Automation;
  booking?: AutoBooking;
  guest?: AutoGuest;
  property?: AutoProperty;
  message?: AutoMessage;
  task?: AutoTask;
  dueAt: Date;
  dedupeKey: string;
}
