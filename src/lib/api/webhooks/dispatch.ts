/**
 * Sender hendelsene som ligger i kø. Kalles av cron hvert minutt (/api/cron/webhooks).
 * Køen, ny-forsøk og avslåing ligger i databasen (20261231130000_public_api.sql).
 */
import "server-only";

import { reportError } from "@/lib/observability";
import { apiDb, type LooseDb } from "../db";
import { BOOKING_COLUMNS, PROPERTY_COLUMNS, TASK_COLUMNS, toBooking, toProperty, toTask, type Row } from "../serialize";
import { sendWebhook, type SendResult } from "./send";
import { sign, SIGNATURE_HEADER } from "./sign";

interface Claimed {
  delivery_id: string;
  organization_id: string;
  url: string;
  secret: string;
  event_id: string;
  event_type: string;
  entity_type: "booking" | "property" | "guest" | "task" | "calendar";
  entity_id: string;
  event_data: Row;
  event_created_at: string;
}

const LOAD = {
  booking: { table: "bookings", columns: BOOKING_COLUMNS, out: (r: Row) => toBooking(r, { guest: false, personal: false }) },
  property: { table: "properties", columns: PROPERTY_COLUMNS, out: toProperty },
  task: { table: "tasks", columns: TASK_COLUMNS, out: toTask },
} as const;

/**
 * Objektet slik det er nå. Gjester sendes bare med ID: persondata hentes av kunden selv med en nøkkel som
 * har tilgang, og blir ikke liggende i logger hos mottakeren. Slettede rader gir null.
 */
async function currentObject(db: LooseDb, c: Pick<Claimed, "organization_id" | "entity_type" | "entity_id" | "event_type">): Promise<unknown> {
  if (c.entity_type === "guest" || c.entity_type === "calendar" || c.event_type.endsWith(".deleted")) return null;
  const l = LOAD[c.entity_type];
  const { data, error } = await db.from(l.table as string).select(l.columns as string).eq("organization_id", c.organization_id).eq("id", c.entity_id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? l.out(data as unknown as Row) : null;
}

export function webhookHeaders(secret: string, body: string, eventId: string, type: string): Record<string, string> {
  return { [SIGNATURE_HEADER]: sign(secret, body), "northguest-event": type, "northguest-event-id": eventId };
}

type Sender = (url: string, body: string, headers: Record<string, string>) => Promise<SendResult>;

export async function dispatchWebhooks(opts: { db?: LooseDb; send?: Sender; budgetMs?: number } = {}): Promise<{ delivered: number; failed: number }> {
  const db = opts.db ?? apiDb();
  const send = opts.send ?? sendWebhook;
  const stopAt = Date.now() + (opts.budgetMs ?? 40_000);
  const result = { delivered: 0, failed: 0 };

  while (Date.now() < stopAt) {
    const { data, error } = await db.rpc("claim_webhook_deliveries", { p_limit: 50 });
    if (error) throw new Error(`claim_webhook_deliveries: ${error.message}`);
    const batch = (data ?? []) as Claimed[];
    if (batch.length === 0) break;
    await Promise.all(
      batch.map(async (c) => {
        let r: SendResult;
        try {
          const body = JSON.stringify({
            id: c.event_id, type: c.event_type, created_at: c.event_created_at,
            entity: { type: c.entity_type, id: c.entity_id }, data: c.event_data ?? {}, object: await currentObject(db, c),
          });
          r = await send(c.url, body, webhookHeaders(c.secret, body, c.event_id, c.event_type));
        } catch (err) {
          await reportError(err, { area: "other", step: "webhook" });
          r = { ok: false, status: null, error: "internal error" };
        }
        result[r.ok ? "delivered" : "failed"] += 1;
        const { error: saveError } = await db.rpc("finish_webhook_delivery", { p_delivery: c.delivery_id, p_ok: r.ok, p_status: r.status, p_error: r.error });
        if (saveError) await reportError(new Error(saveError.message), { area: "other", step: "webhook-save" });
      }),
    );
  }
  return result;
}
