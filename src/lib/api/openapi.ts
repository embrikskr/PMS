/** OpenAPI-beskrivelsen, laget av rutetabellen. Kan lastes inn i Postman o.l. fra /api/v1/openapi.json. */
import "server-only";

import { z } from "zod";
import { company } from "@/lib/company";
import { siteUrl } from "@/lib/supabase/env";
import { routes } from "./routes";

type Json = Record<string, unknown>;
export const schemaOf = (s: z.ZodType, io: "input" | "output" = "input"): Json => {
  const { $schema: _, ...rest } = z.toJSONSchema(s, { io, unrepresentable: "any" }) as Json;
  void _;
  return rest;
};

const problem = { type: "object", properties: { error: { type: "object", properties: { code: { type: "string" }, message: { type: "string" }, details: {}, request_id: { type: "string" } }, required: ["code", "message", "request_id"] } }, required: ["error"] };

export function openApiDocument(): Json {
  const paths: Record<string, Json> = {};
  for (const r of routes) {
    const query = r.query ? schemaOf(r.query) : null;
    const props = (query?.properties ?? {}) as Record<string, Json>;
    const required = (query?.required ?? []) as string[];
    const parameters = [
      ...(r.path.includes("{id}") ? [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }] : []),
      ...Object.entries(props).map(([name, { description, ...schema }]) => ({ name, in: "query", required: required.includes(name), ...(description ? { description } : {}), schema })),
      ...(r.method === "POST" ? [{ name: "Idempotency-Key", in: "header", required: false, description: "Send the same value when you retry, and the request is only done once.", schema: { type: "string", maxLength: 200 } }] : []),
    ];
    (paths[r.path] ??= {})[r.method.toLowerCase()] = {
      tags: [r.group],
      summary: r.summary,
      description: [r.description, r.scope ? `Permission: ${r.scope}` : null].filter(Boolean).join("\n\n"),
      operationId: `${r.method.toLowerCase()}${r.path.replace("{id}", "ById").replace(/\/(\w)/g, (_, c: string) => c.toUpperCase())}`,
      ...(parameters.length ? { parameters } : {}),
      ...(r.body ? { requestBody: { required: !r.bodyOptional, content: { "application/json": { schema: schemaOf(r.body) } } } } : {}),
      responses: {
        [String(r.status ?? 200)]: { description: "OK", content: { "application/json": { schema: schemaOf(r.response, "output") } } },
        default: { description: "Error", content: { "application/json": { schema: problem } } },
      },
    };
  }
  return {
    openapi: "3.1.0",
    info: { title: `${company.product} API`, version: "1.0.0" },
    servers: [{ url: `${siteUrl()}/api/v1` }],
    security: [{ key: [] }],
    components: { securitySchemes: { key: { type: "http", scheme: "bearer" } } },
    paths,
  };
}
