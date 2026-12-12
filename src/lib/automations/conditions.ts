import { daysBetween } from "./schedule";
import type { AutoBooking, AutomationContext, Condition, ConditionField, ConditionOp, PlannedRun } from "./types";

export interface FieldDef {
  field: ConditionField;
  label: string;
  kind: "channel" | "property" | "number" | "language" | "text" | "bool" | "task_type";
  ops: ConditionOp[];
  hint?: string;
}

export const CONDITION_FIELDS: FieldDef[] = [
  { field: "channel", label: "Kanal", kind: "channel", ops: ["in", "not_in"] },
  { field: "property", label: "Eiendom", kind: "property", ops: ["in", "not_in"] },
  { field: "nights", label: "Antall netter", kind: "number", ops: ["gte", "lte"] },
  { field: "guests", label: "Antall gjester", kind: "number", ops: ["gte", "lte"] },
  { field: "guest_language", label: "Gjestens språk", kind: "language", ops: ["in", "not_in"] },
  { field: "guest_country", label: "Gjestens land", kind: "text", ops: ["is", "is_not"] },
  { field: "returning_guest", label: "Gjest som har bodd her før", kind: "bool", ops: ["is_true", "is_false"] },
  { field: "total", label: "Totalbeløp (kr)", kind: "number", ops: ["gte", "lte"] },
  { field: "balance_due", label: "Utestående beløp (kr)", kind: "number", ops: ["gte", "lte"], hint: "0 = fullt betalt" },
  { field: "lead_time_days", label: "Dager fra booking til innsjekk", kind: "number", ops: ["gte", "lte"] },
  { field: "gap_after_days", label: "Ledige netter etter utsjekk", kind: "number", ops: ["gte", "lte"], hint: "Brukes til sen utsjekk" },
  { field: "gap_before_days", label: "Ledige netter før innsjekk", kind: "number", ops: ["gte", "lte"], hint: "Brukes til tidlig innsjekk" },
  { field: "message_contains", label: "Meldingen inneholder", kind: "text", ops: ["contains"], hint: "Kommaseparerte ord" },
  { field: "task_type", label: "Oppgavetype", kind: "task_type", ops: ["in"] },
];

export const OP_LABELS: Record<ConditionOp, string> = {
  is: "er",
  is_not: "er ikke",
  in: "er en av",
  not_in: "er ikke en av",
  gte: "er minst",
  lte: "er høyst",
  contains: "inneholder",
  is_true: "ja",
  is_false: "nei",
};

function neighbours(b: AutoBooking, all: AutoBooking[]) {
  const same = all
    .filter((x) => x.propertyId === b.propertyId && x.id !== b.id && x.status !== "cancelled" && x.status !== "inquiry")
    .sort((x, y) => x.checkIn.localeCompare(y.checkIn));
  const next = same.find((x) => x.checkIn >= b.checkOut);
  const prev = [...same].reverse().find((x) => x.checkOut <= b.checkIn);
  return { next, prev };
}

function asList(v: Condition["value"]): string[] {
  if (Array.isArray(v)) return v.map(String);
  if (v == null || v === "") return [];
  return String(v)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function compare(op: ConditionOp, actual: unknown, value: Condition["value"]): boolean {
  switch (op) {
    case "is":
      return String(actual ?? "").toLowerCase() === String(value ?? "").toLowerCase();
    case "is_not":
      return String(actual ?? "").toLowerCase() !== String(value ?? "").toLowerCase();
    case "in":
      return asList(value).map((s) => s.toLowerCase()).includes(String(actual ?? "").toLowerCase());
    case "not_in":
      return !asList(value).map((s) => s.toLowerCase()).includes(String(actual ?? "").toLowerCase());
    case "gte":
      return typeof actual === "number" && actual >= Number(value);
    case "lte":
      return typeof actual === "number" && actual <= Number(value);
    case "contains": {
      const hay = String(actual ?? "").toLowerCase();
      return asList(value).some((w) => hay.includes(w.toLowerCase()));
    }
    case "is_true":
      return actual === true;
    case "is_false":
      return actual === false;
  }
}

/** Verdien av et felt for en planlagt kjøring. undefined = ikke relevant (betingelsen feiler). */
export function fieldValue(field: ConditionField, run: PlannedRun, ctx: AutomationContext): unknown {
  const b = run.booking;
  const g = run.guest;
  switch (field) {
    case "channel":
      return b?.channel;
    case "property":
      return b?.propertyId ?? run.task?.propertyId ?? undefined;
    case "nights":
      return b?.nights;
    case "guests":
      return b ? b.adults + b.children : undefined;
    case "guest_language":
      return g?.language;
    case "guest_country":
      return g?.country;
    case "returning_guest":
      return g ? g.stays > 1 : undefined;
    case "total":
      return b?.total;
    case "balance_due":
      return b ? Math.max(0, b.total - b.paid) : undefined;
    case "lead_time_days":
      return b ? daysBetween(b.bookedAt.slice(0, 10), b.checkIn) : undefined;
    case "gap_after_days": {
      if (!b) return undefined;
      const { next } = neighbours(b, ctx.bookings);
      return next ? daysBetween(b.checkOut, next.checkIn) : 99;
    }
    case "gap_before_days": {
      if (!b) return undefined;
      const { prev } = neighbours(b, ctx.bookings);
      return prev ? daysBetween(prev.checkOut, b.checkIn) : 99;
    }
    case "message_contains":
      return run.message?.body;
    case "task_type":
      return run.task?.type;
  }
}

export interface ConditionCheck {
  ok: boolean;
  /** Første betingelse som ikke var oppfylt, på norsk. */
  failed?: string;
}

export function checkConditions(conditions: Condition[], run: PlannedRun, ctx: AutomationContext): ConditionCheck {
  for (const c of conditions) {
    const actual = fieldValue(c.field, run, ctx);
    if (actual === undefined || !compare(c.op, actual, c.value)) {
      return { ok: false, failed: describeCondition(c) };
    }
  }
  return { ok: true };
}

export function describeCondition(c: Condition, names?: { properties?: Record<string, string> }): string {
  const def = CONDITION_FIELDS.find((f) => f.field === c.field);
  const label = def?.label ?? c.field;
  if (c.op === "is_true" || c.op === "is_false") return `${label}: ${OP_LABELS[c.op]}`;
  let value = asList(c.value);
  if (c.field === "property" && names?.properties) value = value.map((id) => names.properties![id] ?? id);
  return `${label} ${OP_LABELS[c.op]} ${value.join(", ")}`;
}
