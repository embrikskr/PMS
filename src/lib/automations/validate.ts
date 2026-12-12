/** Validering av automasjoner fra byggeren / AI (zod). */
import { z } from "zod";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const TriggerSchema = z.object({
  type: z.enum(["booking_created", "booking_cancelled", "inquiry_received", "message_received", "task_completed", "check_in", "check_out"]),
  offsetDays: z.number().int().min(-90).max(365).optional(),
  at: time.nullable().optional(),
  delayMinutes: z.number().int().min(0).max(60 * 24 * 30).optional(),
});

export const ConditionSchema = z.object({
  field: z.enum([
    "channel",
    "property",
    "nights",
    "guests",
    "guest_language",
    "guest_country",
    "returning_guest",
    "total",
    "balance_due",
    "lead_time_days",
    "gap_after_days",
    "gap_before_days",
    "message_contains",
    "task_type",
  ]),
  op: z.enum(["is", "is_not", "in", "not_in", "gte", "lte", "contains", "is_true", "is_false"]),
  value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string()), z.null()]).optional(),
});

const taskKind = z.enum(["cleaning", "maintenance", "inspection", "check_in", "check_out", "laundry", "restock", "other"]);

export const ActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("send_message"),
    body: z.string().min(1).max(5000),
    subject: z.string().max(200).optional(),
    medium: z.enum(["channel", "email", "sms"]),
    aiPersonalize: z.boolean().optional(),
    requireApproval: z.boolean().optional(),
    templateId: z.string().nullable().optional(),
  }),
  z.object({
    type: z.literal("create_task"),
    taskType: taskKind,
    title: z.string().min(1).max(200),
    description: z.string().max(2000).optional(),
    assignee: z.string().max(120).nullable().optional(),
    dueRelativeTo: z.enum(["check_in", "check_out", "trigger"]),
    dueOffsetHours: z.number().min(-24 * 30).max(24 * 30).optional(),
    priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
    checklist: z.array(z.string().max(200)).max(40).optional(),
  }),
  z.object({
    type: z.literal("notify"),
    to: z.string().min(1).max(120),
    via: z.enum(["app", "email", "sms"]),
    message: z.string().min(1).max(1000),
  }),
  z.object({
    type: z.literal("add_tag"),
    target: z.enum(["guest", "booking"]),
    tag: z.string().min(1).max(40),
  }),
]);

export const AutomationInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Gi automasjonen et navn").max(120),
  description: z.string().max(500).nullable().optional(),
  enabled: z.boolean(),
  preset: z.string().nullable().optional(),
  trigger: TriggerSchema,
  conditions: z.array(ConditionSchema).max(20),
  actions: z.array(ActionSchema).min(1, "Legg til minst én handling").max(10),
  propertyIds: z.array(z.string()).nullable().optional(),
});
