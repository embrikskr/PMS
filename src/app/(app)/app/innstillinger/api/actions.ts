"use server";
/** Nøkler og webhooks for kundens egne systemer. Bare eier og administrator, i egen organisasjon (RLS gjelder i tillegg). */
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getLocale } from "@/i18n/server";
import { apiText, type ApiText } from "@/i18n/messages/app/api";
import { cleanScopes, generateKey, generateWebhookSecret, RESOURCES, type Resource } from "@/lib/api/keys";
import { EVENT_TYPES } from "@/lib/api/schemas";
import { webhookHeaders } from "@/lib/api/webhooks/dispatch";
import { checkWebhookUrl, sendWebhook } from "@/lib/api/webhooks/send";
import { reportError } from "@/lib/observability";
import { requireOrgRole, type AnyDb } from "@/lib/server/org-route";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "../../actions";

const MAX_KEYS = 20;
const MAX_HOOKS = 10;
type ErrorCode = keyof ApiText["errors"];
class Refused extends Error {
  constructor(public code: ErrorCode) {
    super(code);
  }
}

async function asAdmin<T>(fn: (db: AnyDb, org: string, userId: string) => Promise<T>): Promise<ActionResult<T>> {
  const t = apiText[await getLocale()];
  const gate = await requireOrgRole(["owner", "admin"]);
  if (!gate.ok) return { ok: false, error: t.adminOnly };
  if (gate.demo) return { ok: false, error: t.errors.demo };
  try {
    const data = await fn((await createClient()) as unknown as AnyDb, gate.org.organization.id, gate.org.user.id);
    revalidatePath("/app/innstillinger/api");
    return { ok: true, data };
  } catch (err) {
    if (err instanceof Refused) return { ok: false, error: t.errors[err.code] };
    await reportError(err, { area: "other", step: "api-settings" });
    return { ok: false, error: t.errors.failed };
  }
}

function ok(error: { message: string } | null): asserts error is null {
  if (error) throw new Error(error.message);
}

export async function createApiKeyAction(name: string, scopes: string[]) {
  return asAdmin(async (db, org, userId) => {
    const clean = String(name ?? "").trim().slice(0, 80);
    const allowed = cleanScopes(Array.isArray(scopes) ? scopes : []);
    if (!clean) throw new Refused("name");
    if (!allowed.length) throw new Refused("scopes");
    const { count, error: countError } = await db.from("api_keys").select("id", { count: "exact", head: true }).eq("organization_id", org).is("revoked_at", null);
    ok(countError);
    if ((count ?? 0) >= MAX_KEYS) throw new Refused("tooMany");
    const k = generateKey();
    const { error } = await db.from("api_keys").insert({ organization_id: org, name: clean, prefix: k.prefix, key_hash: k.hash, scopes: allowed, created_by: userId });
    ok(error);
    return { key: k.key };
  });
}

/** Raden beholdes med tidspunkt, så det går an å se hva en gammel nøkkel har gjort. */
export async function revokeApiKeyAction(id: string) {
  return asAdmin(async (db, org) => {
    const { error } = await db.from("api_keys").update({ revoked_at: new Date().toISOString() }).eq("organization_id", org).eq("id", id);
    ok(error);
  });
}

const ENTITY: Record<Resource, string> = { properties: "property", calendar: "calendar", bookings: "booking", guests: "guest", tasks: "task" };

export async function createWebhookAction(url: string, resources: string[]) {
  return asAdmin(async (db, org) => {
    const address = String(url ?? "").trim();
    const bad = checkWebhookUrl(address);
    if (bad) throw new Refused(bad);
    const chosen = RESOURCES.filter((r) => Array.isArray(resources) && resources.includes(r));
    if (!chosen.length) throw new Refused("events");
    const { count, error: countError } = await db.from("webhook_endpoints").select("id", { count: "exact", head: true }).eq("organization_id", org);
    ok(countError);
    if ((count ?? 0) >= MAX_HOOKS) throw new Refused("tooMany");
    const secret = generateWebhookSecret();
    const events = EVENT_TYPES.filter((e) => chosen.some((r) => e.startsWith(`${ENTITY[r]}.`)));
    const { error } = await db.from("webhook_endpoints").insert({ organization_id: org, url: address, secret, events });
    ok(error);
    return { secret };
  });
}

export async function setWebhookEnabledAction(id: string, enabled: boolean) {
  return asAdmin(async (db, org) => {
    const { error } = await db.from("webhook_endpoints").update({ enabled: enabled === true, failure_count: 0, disabled_at: null }).eq("organization_id", org).eq("id", id);
    ok(error);
  });
}

export async function deleteWebhookAction(id: string) {
  return asAdmin(async (db, org) => {
    const { error } = await db.from("webhook_endpoints").delete().eq("organization_id", org).eq("id", id);
    ok(error);
  });
}

/** Sender én signert prøvemelding med en gang, uten å gå via køen. */
export async function testWebhookAction(id: string) {
  return asAdmin(async (db, org) => {
    const { data, error } = await db.from("webhook_endpoints").select("url, secret").eq("organization_id", org).eq("id", id).maybeSingle();
    ok(error);
    if (!data) throw new Refused("failed");
    const eventId = randomUUID();
    const body = JSON.stringify({ id: eventId, type: "test", created_at: new Date().toISOString(), entity: null, data: {}, object: null });
    const r = await sendWebhook(data.url, body, webhookHeaders(data.secret, body, eventId, "test"));
    return { delivered: r.ok, reason: r.error };
  });
}
