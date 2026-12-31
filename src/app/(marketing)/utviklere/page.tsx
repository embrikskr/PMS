import type { Metadata } from "next";
import { Container } from "@/components/marketing/ui";
import { schemaOf } from "@/lib/api/openapi";
import { routes, type RouteInfo } from "@/lib/api/routes";
import { EVENT_TYPES } from "@/lib/api/schemas";
import { company } from "@/lib/company";
import { siteUrl } from "@/lib/supabase/env";

// Dokumentasjon for kundens utviklere. Bare på engelsk, og delt med lenke: ikke i menyen eller i søk.
export const metadata: Metadata = { title: "API documentation", robots: { index: false, follow: false } };

type Schema = { type?: string | string[]; format?: string; enum?: unknown[]; const?: unknown; description?: string; default?: unknown; properties?: Record<string, Schema>; required?: string[]; items?: Schema; anyOf?: Schema[] };

const GROUPS = [...new Set(routes.map((r) => r.group))];
const anchor = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const routeId = (r: RouteInfo) => anchor(`${r.method} ${r.path}`);

function typeName(s: Schema): string {
  if (s.anyOf) return [...new Set(s.anyOf.map(typeName))].join(" or ");
  if (s.enum) return s.enum.join(" | ");
  if (s.const !== undefined) return String(s.const);
  if (s.type === "array") return `list of ${s.items?.properties ? "objects" : typeName(s.items ?? {})}`;
  if (s.format === "uuid") return "uuid";
  return Array.isArray(s.type) ? s.type.join(" or ") : (s.type ?? "any");
}

/** Felt i objekter og lister av objekter vises som «address.city» og «changes[].price». */
function flatten(s: Schema, prefix = "", parentRequired = true): { name: string; schema: Schema; required: boolean }[] {
  const object = s.properties ? s : s.anyOf?.find((x) => x.properties);
  return Object.entries(object?.properties ?? {}).flatMap(([key, v]) => {
    const name = prefix + key;
    const required = parentRequired && !!object?.required?.includes(key);
    const list = v.type === "array" && v.items?.properties;
    const nested = list ? flatten(v.items!, `${name}[].`) : v.properties || v.anyOf?.some((x) => x.properties) ? flatten(v, `${name}.`) : [];
    return [{ name, schema: v, required }, ...nested];
  });
}

function Fields({ title, schema, showRequired }: { title: string; schema: Schema; showRequired?: boolean }) {
  const rows = flatten(schema);
  if (!rows.length) return null;
  return (
    <div className="mt-5">
      <h4 className="text-sm font-semibold text-fjord-900">{title}</h4>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className="border-t border-fjord-800/10 align-top">
                <td className="py-2 pr-4 font-mono text-[13px] text-fjord-900">{r.name}{showRequired && r.required && <span className="ml-2 font-sans text-xs text-muted">required</span>}</td>
                <td className="py-2 pr-4 font-mono text-[13px] break-words text-muted">{typeName(r.schema)}</td>
                <td className="w-2/5 py-2 text-muted">{r.schema.description}{r.schema.default !== undefined && ` Default: ${String(r.schema.default)}.`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const Code = ({ children }: { children: string }) => <pre className="mt-4 overflow-x-auto rounded-md bg-fjord-950 p-4 text-[13px] leading-relaxed text-white"><code>{children}</code></pre>;
const C = ({ children }: { children: React.ReactNode }) => <code className="rounded bg-fjord-800/5 px-1 py-0.5 font-mono text-[0.9em]">{children}</code>;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section id={anchor(title)} className="scroll-mt-28">
      <h2 className="text-2xl font-semibold text-fjord-900">{title}</h2>
      <div className="mt-3 max-w-2xl space-y-3 leading-relaxed text-muted">{children}</div>
    </section>
  );
}

const ERRORS: [string, string][] = [
  ["400", "The body is not valid JSON."],
  ["401", "The key is missing, wrong or deleted."],
  ["403", "The key does not have the permission this call needs."],
  ["404", "The record does not exist, or it is not yours."],
  ["409", "The request conflicts with the current state, for example dates_unavailable or managed_by_channel."],
  ["422", "A field is not valid. details lists which ones."],
  ["429", "Too many requests. Wait for the number of seconds in Retry-After."],
  ["500", "Something failed on our side. Send us the request_id."],
];

export default function DevelopersPage() {
  const base = `${siteUrl()}/api/v1`;
  const guide = ["Get started", "Keep your system in sync", "Webhooks", "Errors and limits"];
  return (
    <div lang="en" className="pt-28 pb-24">
      <Container>
        <h1 className="text-4xl font-semibold tracking-tight text-fjord-900 sm:text-5xl">{company.product} API</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">Connect your own system to properties, bookings, guests, calendar, prices and tasks.</p>

        <div className="mt-14 gap-14 lg:grid lg:grid-cols-[200px_minmax(0,1fr)]">
          <nav aria-label="Contents" className="hidden text-sm lg:block">
            <ul className="sticky top-28 space-y-2">
              {[...guide, ...GROUPS].map((g) => <li key={g}><a href={`#${anchor(g)}`} className="text-muted hover:text-fjord-900">{g}</a></li>)}
              <li className="pt-3"><a href="/api/v1/openapi.json" className="font-medium text-fjord-700 underline">OpenAPI file</a></li>
            </ul>
          </nav>

          <div className="min-w-0 space-y-16">
            <Section title="Get started">
              <p>Create a key in {company.product} under Settings, API. Choose what the key can read and change. Send it with every request, and only from your server, never from a browser or an app.</p>
              <Code>{`curl ${base}/me \\
  -H "Authorization: Bearer ng_live_..."`}</Code>
              <p>Requests and responses are JSON. Dates are <C>YYYY-MM-DD</C>, times are ISO 8601, and amounts are in the currency of the property. A key only reaches the data of the company that created it.</p>
              <p>You can import the <a href="/api/v1/openapi.json" className="font-medium text-fjord-700 underline">OpenAPI file</a> into Postman or use it to generate a client.</p>
            </Section>

            <Section title="Keep your system in sync">
              <p>Store your own ID in <C>external_id</C> on properties, bookings, guests and tasks. You can then look up any record with <C>?external_id=</C>.</p>
              <p>Lists are sorted by when records last changed, oldest first. For the first import, follow <C>next_cursor</C> until it is null. After that, ask only for changes. Start a few minutes before your last sync, so nothing is missed. A record can appear twice.</p>
              <Code>{`curl "${base}/bookings?updated_since=2027-02-01T08:00:00Z&limit=100" \\
  -H "Authorization: Bearer ng_live_..."`}</Code>
              <p>Send an <C>Idempotency-Key</C> with a unique value when you create something. If the connection drops, retry with the same value within 24 hours, and you get the first result back instead of a second booking.</p>
              <Code>{`curl -X POST ${base}/bookings \\
  -H "Authorization: Bearer ng_live_..." \\
  -H "Idempotency-Key: order-8841" \\
  -H "Content-Type: application/json" \\
  -d '{
    "external_id": "8841",
    "property_id": "7f1c...",
    "check_in": "2027-02-12",
    "check_out": "2027-02-15",
    "adults": 4,
    "guest": { "first_name": "Kari", "last_name": "Nordmann", "email": "kari@example.com" }
  }'`}</Code>
              <p>Bookings from Airbnb, Booking.com and other channels have <C>editable: false</C>. Dates, guests and price are changed on the channel, and the change then shows up here.</p>
            </Section>

            <Section title="Webhooks">
              <p>Add your address in {company.product} under Settings, API. We send a POST to it within a couple of minutes when something changes, no matter where the change was made.</p>
              <Code>{`{
  "id": "0b8e...",
  "type": "booking.created",
  "created_at": "2027-02-01T09:12:44Z",
  "entity": { "type": "booking", "id": "c41d..." },
  "data": {},
  "object": { "id": "c41d...", "status": "confirmed", ... }
}`}</Code>
              <p><C>object</C> is the record as it is when we send it. It is null for guests, calendar changes and deleted records. Webhooks never contain guest names, contact details or notes: fetch those with your key. For <C>calendar.updated</C>, <C>entity.id</C> is the property, and <C>data</C> has the first and last night that changed.</p>
              <p>Answer with a 2xx status within 10 seconds. If you don&apos;t, we try up to 8 times over about two days, and then turn the webhook off if nothing gets through. Messages can arrive twice or out of order, so use <C>id</C> to skip repeats. If you have been down, catch up with <a href="#get-events" className="font-medium text-fjord-700 underline">the events list</a>.</p>
              <p>Check the signature with the secret you got when you added the webhook:</p>
              <Code>{`import { createHmac, timingSafeEqual } from "node:crypto";

// body must be the raw text, before it is parsed as JSON
function isFromNorthguest(body, header, secret) {
  const [, t, v1] = /^t=(\\d+),v1=([0-9a-f]{64})$/.exec(header ?? "") ?? [];
  if (!t || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const expected = createHmac("sha256", secret).update(t + "." + body).digest();
  return timingSafeEqual(expected, Buffer.from(v1, "hex"));
}

isFromNorthguest(rawBody, request.headers["northguest-signature"], secret);`}</Code>
              <p>Types: {EVENT_TYPES.map((e, i) => <span key={e}>{i > 0 && ", "}<C>{e}</C></span>)}. The test button sends <C>test</C>.</p>
            </Section>

            <Section title="Errors and limits">
              <Code>{`{ "error": { "code": "dates_unavailable", "message": "The dates are not available.", "request_id": "..." } }`}</Code>
              <p>Use <C>code</C> in your program. <C>message</C> is for people and can change.</p>
              <table className="w-full text-left text-sm">
                <tbody>{ERRORS.map(([code, text]) => <tr key={code} className="border-t border-fjord-800/10 align-top"><td className="py-2 pr-6 font-mono text-fjord-900">{code}</td><td className="py-2">{text}</td></tr>)}</tbody>
              </table>
              <p>Each key can make 300 requests per minute. <C>RateLimit-Remaining</C> in the response shows how many are left.</p>
            </Section>

            {GROUPS.map((g) => (
              <section key={g} id={anchor(g)} className="scroll-mt-28">
                <h2 className="text-2xl font-semibold text-fjord-900">{g}</h2>
                <div className="mt-4 border-b border-fjord-800/10">
                  {routes.filter((r) => r.group === g).map((r) => (
                    <details key={routeId(r)} id={routeId(r)} className="scroll-mt-28 border-t border-fjord-800/10 py-4">
                      <summary className="cursor-pointer">
                        <span className="ml-1 font-medium text-fjord-900">{r.summary}</span>
                        <code className="mt-1 block pl-5 font-mono text-[13px] break-all text-muted">{r.method} {r.path}</code>
                      </summary>
                      <div className="pt-3 pl-5">
                        {r.description && <p className="max-w-2xl text-muted">{r.description}</p>}
                        {r.scope && <p className="mt-2 text-sm text-muted">Permission: <C>{r.scope}</C></p>}
                        {r.query && <Fields title="Query" schema={schemaOf(r.query) as Schema} showRequired />}
                        {r.body && <Fields title="Body" schema={schemaOf(r.body) as Schema} showRequired />}
                        <Fields title="Response" schema={schemaOf(r.response, "output") as Schema} />
                      </div>
                    </details>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </Container>
    </div>
  );
}
