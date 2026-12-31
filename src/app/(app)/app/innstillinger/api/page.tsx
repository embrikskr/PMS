import { getLocale } from "@/i18n/server";
import { apiText } from "@/i18n/messages/app/api";
import { hasScope, RESOURCES, type Resource } from "@/lib/api/keys";
import { requireOrgRole, type AnyDb } from "@/lib/server/org-route";
import { createClient } from "@/lib/supabase/server";
import { ApiView, type HookRow, type KeyRow } from "./ApiView";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  return { title: apiText[await getLocale()].title };
}

type Raw = Record<string, unknown> & { id: string };
const ENTITY: Record<string, Resource> = { property: "properties", calendar: "calendar", booking: "bookings", guest: "guests", task: "tasks" };

const DEMO_KEYS: KeyRow[] = [{ id: "demo", name: "Adminsystem", prefix: "ng_live_8fK2", access: { properties: "read", calendar: "write", bookings: "write", guests: "read", tasks: "write" }, createdAt: "2027-01-04T09:00:00Z", lastUsedAt: "2027-01-12T07:42:00Z" }];
const DEMO_HOOKS: HookRow[] = [{ id: "demo", url: "https://admin.example.com/northguest", resources: ["bookings", "calendar", "tasks"], enabled: true, stopped: false, failures: 0, lastDeliveryAt: "2027-01-12T07:42:00Z" }];

export default async function ApiSettingsPage() {
  const gate = await requireOrgRole(["owner", "admin"]);
  if (!gate.ok) return <ApiView state="forbidden" keys={[]} hooks={[]} />;
  if (gate.demo) return <ApiView state="demo" keys={DEMO_KEYS} hooks={DEMO_HOOKS} />;

  const org = gate.org.organization.id;
  const db = (await createClient()) as unknown as AnyDb;
  // Hemmeligheten til webhooken og hashen av nøkkelen sendes aldri til nettleseren.
  const [keys, hooks] = await Promise.all([
    db.from("api_keys").select("id, name, prefix, scopes, created_at, last_used_at").eq("organization_id", org).is("revoked_at", null).order("created_at"),
    db.from("webhook_endpoints").select("id, url, events, enabled, disabled_at, failure_count, last_delivery_at").eq("organization_id", org).order("created_at"),
  ]);
  if (keys.error || hooks.error) throw new Error((keys.error ?? hooks.error)!.message);
  return (
    <ApiView
      state="live"
      keys={((keys.data ?? []) as Raw[]).map((k) => ({
        id: k.id, name: String(k.name), prefix: String(k.prefix), createdAt: String(k.created_at), lastUsedAt: (k.last_used_at as string) ?? null,
        access: Object.fromEntries(RESOURCES.map((r) => [r, hasScope(k.scopes as string[], `${r}:write`) ? "write" : hasScope(k.scopes as string[], `${r}:read`) ? "read" : "none"])) as KeyRow["access"],
      }))}
      hooks={((hooks.data ?? []) as Raw[]).map((h) => ({
        id: h.id, url: String(h.url), enabled: !!h.enabled, stopped: !h.enabled && !!h.disabled_at, failures: Number(h.failure_count ?? 0), lastDeliveryAt: (h.last_delivery_at as string) ?? null,
        resources: [...new Set((h.events as string[]).map((e) => ENTITY[e.split(".")[0]]).filter(Boolean))],
      }))}
    />
  );
}
