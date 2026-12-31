/** Felles inngang for /api/v1: nøkkel, kvote, tilgang, validering, idempotens og feilsvar. */
import "server-only";

import { createHash, randomUUID } from "node:crypto";
import type { z } from "zod";
import { reportError } from "@/lib/observability";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { apiDb, type LooseDb } from "./db";
import { isUuid } from "./cursor";
import { ApiError, invalid } from "./errors";
import { hashKey, hasScope, keyFromHeader } from "./keys";
import { openApiDocument } from "./openapi";
import type { Ctx } from "./resources";
import { routes, type Route } from "./routes";

const MAX_BODY = 256 * 1024;

type Headers_ = Record<string, string>;
const reply = (status: number, body: unknown, headers: Headers_) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });

function match(method: string, path: string): { route: Route; id: string } {
  let known = false;
  for (const route of routes) {
    const want = route.path.split("/");
    const got = path.split("/");
    if (want.length !== got.length) continue;
    let id = "";
    if (!want.every((w, i) => (w === "{id}" ? ((id = got[i]), true) : w === got[i]))) continue;
    known = true;
    if (route.method !== method) continue;
    if (id && !isUuid(id)) throw new ApiError(404, "not_found", "The ID in the address is not valid.");
    return { route, id };
  }
  if (known) throw new ApiError(405, "method_not_allowed", `${method} is not supported here.`);
  throw new ApiError(404, "not_found", "No such address. See the documentation.");
}

function parse(schema: z.ZodType, input: unknown): never {
  const r = schema.safeParse(input);
  if (!r.success) {
    const details = r.error.issues.map((i) => ({ field: i.path.join(".") || null, message: i.message }));
    throw invalid("Some fields are not valid. See details.", details);
  }
  return r.data as never;
}

async function readBody(req: Request, route: Route): Promise<{ raw: string; json: unknown }> {
  const raw = await req.text();
  if (Buffer.byteLength(raw) > MAX_BODY) throw new ApiError(413, "too_large", "The request is too large (max 256 KB).");
  if (!raw.trim()) {
    if (route.bodyOptional) return { raw, json: {} };
    throw new ApiError(400, "invalid_json", "Send a JSON body.");
  }
  try {
    return { raw, json: JSON.parse(raw) };
  } catch {
    throw new ApiError(400, "invalid_json", "The body is not valid JSON.");
  }
}

/** Reserverer nøkkelen før noe kjøres. Gir et lagret svar tilbake hvis kallet alt er gjort. */
async function reserveIdempotency(db: LooseDb, keyId: string, key: string, hash: string): Promise<{ status: number; response: unknown } | null> {
  if (key.length > 200) throw invalid("Idempotency-Key can be at most 200 characters.");
  const { error } = await db.from("api_idempotency").insert({ api_key_id: keyId, key, request_hash: hash });
  if (!error) return null;
  if (error.code !== "23505") throw new Error(error.message);
  const { data } = await db.from("api_idempotency").select("request_hash, status, response").eq("api_key_id", keyId).eq("key", key).maybeSingle();
  if (data && data.request_hash !== hash) throw new ApiError(422, "idempotency_key_reused", "This Idempotency-Key was used for a different request.");
  if (!data || data.status === null) throw new ApiError(409, "request_in_progress", "The first request with this Idempotency-Key is not finished. Check the result before you try again.");
  return { status: data.status, response: data.response };
}

/** Skriv det kunden gjorde via API i aktivitetsloggen. Feiler loggen, står endringen likevel. */
async function logWrite(ctx: Ctx, route: Route, result: unknown) {
  const id = (result as { id?: string } | null)?.id ?? null;
  const { error } = await ctx.db.from("activity_log").insert({
    organization_id: ctx.org, actor_type: "api", entity_type: route.scope?.split(":")[0] ?? "api", entity_id: id,
    action: route.method === "POST" ? "api_post" : "api_patch", summary: `API: ${ctx.key.name}`, data: { key_id: ctx.key.id, path: route.path },
  });
  if (error) await reportError(new Error(error.message), { area: "other", step: "api-log" });
}

export async function handleApi(req: Request, segments: string[]): Promise<Response> {
  const requestId = randomUUID();
  const headers: Headers_ = { "x-request-id": requestId };
  try {
    const path = `/${segments.join("/")}`;
    if (path === "/openapi.json" && req.method === "GET") return reply(200, openApiDocument(), { ...headers, "cache-control": "public, max-age=300" });
    if (!isSupabaseConfigured) throw new ApiError(503, "unavailable", "The API is not available in demo mode.");

    const key = keyFromHeader(req.headers.get("authorization"));
    if (!key) throw new ApiError(401, "unauthorized", "Send your key as: Authorization: Bearer ng_live_...");
    const db = apiDb();
    const { data: auth, error } = await db.rpc("api_authenticate", { p_hash: hashKey(key) });
    if (error) throw new Error(`api_authenticate: ${error.message}`);
    if (!auth) throw new ApiError(401, "unauthorized", "The key is not valid, or it has been revoked.");
    headers["ratelimit-limit"] = String(auth.limit);
    headers["ratelimit-remaining"] = String(auth.remaining);
    headers["ratelimit-reset"] = String(auth.reset);
    if (!auth.allowed) {
      headers["retry-after"] = String(auth.reset);
      throw new ApiError(429, "rate_limited", `Too many requests. Try again in ${auth.reset} seconds.`);
    }

    const { route, id } = match(req.method, path);
    if (route.scope && !hasScope(auth.scopes, route.scope)) throw new ApiError(403, "missing_permission", `This key does not have the ${route.scope} permission.`);
    const ctx: Ctx = { db, org: auth.organization_id, scopes: auth.scopes, key: { id: auth.key_id, name: auth.name, limit: auth.limit } };
    const url = new URL(req.url);

    if (route.method === "GET") return reply(200, await route.run(ctx, id, parse(route.query!, Object.fromEntries(url.searchParams))), headers);

    const { raw, json } = await readBody(req, route);
    const input = parse(route.body!, json);
    const idem = route.method === "POST" ? req.headers.get("idempotency-key") : null;
    if (idem) {
      const earlier = await reserveIdempotency(db, ctx.key.id, idem, createHash("sha256").update(`${path}\n${raw}`).digest("hex"));
      if (earlier) return reply(earlier.status, earlier.response, { ...headers, "idempotent-replayed": "true" });
    }
    const status = route.status ?? 200;
    let result: unknown;
    try {
      result = await route.run(ctx, id, input);
    } catch (err) {
      // Avvist før noe ble lagret: nøkkelen kan brukes på nytt. Ved intern feil vet vi ikke, så da beholdes den.
      if (idem && err instanceof ApiError) await db.from("api_idempotency").delete().eq("api_key_id", ctx.key.id).eq("key", idem);
      throw err;
    }
    if (idem) await db.from("api_idempotency").update({ status, response: result }).eq("api_key_id", ctx.key.id).eq("key", idem);
    await logWrite(ctx, route, result);
    return reply(status, result, headers);
  } catch (err) {
    if (err instanceof ApiError) {
      return reply(err.status, { error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}), request_id: requestId } }, headers);
    }
    await reportError(err, { area: "other", step: "api", requestId });
    return reply(500, { error: { code: "internal_error", message: "Something went wrong on our side.", request_id: requestId } }, headers);
  }
}
