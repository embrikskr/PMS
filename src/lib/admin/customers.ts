import "server-only";
import { getPlan, planPrice } from "@/lib/billing/plans";
import { offerTotal } from "@/lib/billing/offers";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/server";
import { getPaymentStore } from "@/lib/payments/store";
import type { BillingOffer, Subscription } from "@/lib/payments/types";

/**
 * Northguest-admin: alle kundene (organisasjonene) på tvers, med service_role.
 * Uten Supabase (demo/lokalt) vises et lite sett eksempelkunder, merket som demo.
 * Bare for sider som allerede har sjekket requirePlatformAdmin().
 */

export interface CustomerMember {
  userId: string;
  email: string | null;
  name: string | null;
  role: string;
  lastSignInAt: string | null;
  confirmed: boolean;
}

export interface CustomerRow {
  id: string;
  name: string;
  slug: string;
  country: string;
  orgNumber: string | null;
  email: string | null;
  phone: string | null;
  createdAt: string;
  plan: string;
  /** Aktive enheter (units.count summert). */
  units: number;
  properties: number;
  members: CustomerMember[];
  ownerEmail: string | null;
  lastSignInAt: string | null;
  subscription: Pick<Subscription, "plan" | "status" | "units" | "interval" | "currentPeriodEnd" | "cancelAtPeriodEnd" | "offerId"> | null;
  /** Månedlig beløp i øre ekskl. mva (NOK) for betalende abonnement, ellers 0. */
  monthly: number;
  demo?: boolean;
}

export interface CustomerDetail extends CustomerRow {
  propertyList: { id: string; name: string; status: string; city: string | null; units: number }[];
  bookings: { last30: number; next30: number; total: number };
  /** Kalenderkoblinger per kanal: antall, hvor mange som har feil, siste synk. */
  channels: { channel: string; count: number; failing: number; lastSyncAt: string | null }[];
  offers: BillingOffer[];
}

const PAYING = new Set(["active", "past_due", "trialing"]);

/** Månedsbeløp (øre ekskl. mva) for et abonnement. Ren funksjon for tester. */
export function monthlyAmount(sub: CustomerRow["subscription"], offers: BillingOffer[]): number {
  if (!sub || !PAYING.has(sub.status)) return 0;
  if (sub.offerId) {
    const offer = offers.find((o) => o.id === sub.offerId);
    if (!offer) return 0;
    const total = offerTotal(offer);
    return offer.interval === "year" ? Math.round(total / 12) : total;
  }
  const plan = getPlan(sub.plan);
  if (!plan || !plan.selfServe) return 0;
  const period = planPrice(plan, sub.units, sub.interval);
  return sub.interval === "year" ? Math.round(period / 12) : period;
}

function liveMode() {
  return isSupabaseConfigured && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

// Løs klient: noen tabeller står ikke i de genererte typene.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = () => createAdminClient() as any;

function check<T>(res: { data: unknown; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return (res.data ?? []) as T;
}

/** Kjør en spørring og få radene typet, eller en feil med hva som feilet. */
async function rows<T>(q: PromiseLike<{ data: unknown; error: { message: string } | null }>, what: string): Promise<T> {
  return check<T>(await q, what);
}

type UserInfo = { email: string | null; name: string | null; lastSignInAt: string | null; confirmed: boolean };

async function usersById(): Promise<Map<string, UserInfo>> {
  const map = new Map<string, UserInfo>();
  const client = createAdminClient();
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`Brukere: ${error.message}`);
    for (const u of data.users) {
      map.set(u.id, {
        email: u.email ?? null,
        name: (u.user_metadata?.full_name as string | undefined) ?? null,
        lastSignInAt: u.last_sign_in_at ?? null,
        confirmed: Boolean(u.email_confirmed_at),
      });
    }
    if (data.users.length < 1000) break;
  }
  return map;
}

type OrgRow = {
  id: string;
  name: string;
  slug: string;
  country: string;
  org_number: string | null;
  email: string | null;
  phone: string | null;
  plan: string;
  created_at: string;
};
type SubRow = {
  organization_id: string;
  plan: Subscription["plan"];
  status: Subscription["status"];
  units: number;
  billing_interval: Subscription["interval"];
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  offer_id: string | null;
};

const ROLE_ORDER = ["owner", "admin", "manager", "staff", "cleaner"];

function buildRow(
  o: OrgRow,
  members: { organization_id: string; user_id: string; role: string }[],
  units: { organization_id: string; count: number }[],
  props: { organization_id: string }[],
  sub: SubRow | undefined,
  users: Map<string, UserInfo>,
  offers: BillingOffer[],
): CustomerRow {
  const m: CustomerMember[] = members
    .filter((x) => x.organization_id === o.id)
    .map((x) => {
      const u = users.get(x.user_id);
      return { userId: x.user_id, role: x.role, email: u?.email ?? null, name: u?.name ?? null, lastSignInAt: u?.lastSignInAt ?? null, confirmed: u?.confirmed ?? false };
    })
    .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
  const subscription: CustomerRow["subscription"] = sub
    ? {
        plan: sub.plan,
        status: sub.status,
        units: sub.units,
        interval: sub.billing_interval,
        currentPeriodEnd: sub.current_period_end,
        cancelAtPeriodEnd: sub.cancel_at_period_end,
        offerId: sub.offer_id,
      }
    : null;
  const last = m.map((x) => x.lastSignInAt).filter(Boolean).sort().at(-1) ?? null;
  return {
    id: o.id,
    name: o.name,
    slug: o.slug,
    country: o.country,
    orgNumber: o.org_number,
    email: o.email,
    phone: o.phone,
    createdAt: o.created_at,
    plan: o.plan,
    units: units.filter((u) => u.organization_id === o.id).reduce((s, u) => s + (u.count ?? 1), 0),
    properties: props.filter((p) => p.organization_id === o.id).length,
    members: m,
    ownerEmail: m.find((x) => x.role === "owner")?.email ?? m[0]?.email ?? null,
    lastSignInAt: last,
    subscription,
    monthly: monthlyAmount(subscription, offers),
  };
}

export async function listCustomers(): Promise<CustomerRow[]> {
  if (!liveMode()) return demoCustomers();
  const c = db();
  const [orgs, members, units, props, subs, users, offers] = await Promise.all([
    rows<OrgRow[]>(c.from("organizations").select("id,name,slug,country,org_number,email,phone,plan,created_at").order("created_at", { ascending: false }), "Kunder"),
    rows<{ organization_id: string; user_id: string; role: string }[]>(c.from("organization_members").select("organization_id,user_id,role"), "Medlemmer"),
    rows<{ organization_id: string; count: number }[]>(c.from("units").select("organization_id,count").eq("is_active", true), "Enheter"),
    rows<{ organization_id: string }[]>(c.from("properties").select("organization_id").neq("status", "archived"), "Eiendommer"),
    rows<SubRow[]>(c.from("subscriptions").select("*"), "Abonnement"),
    usersById(),
    getPaymentStore().listOffers(),
  ]);
  return orgs.map((o) => buildRow(o, members, units, props, subs.find((s) => s.organization_id === o.id), users, offers));
}

export async function getCustomer(id: string): Promise<CustomerDetail | null> {
  if (!liveMode()) {
    const row = demoCustomers().find((c) => c.id === id);
    return row ? { ...row, ...demoDetail(row) } : null;
  }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const c = db();
  const org = check<OrgRow[]>(await c.from("organizations").select("id,name,slug,country,org_number,email,phone,plan,created_at").eq("id", id), "Kunde")[0];
  if (!org) return null;
  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const back = iso(new Date(today.getTime() - 30 * 864e5));
  const fwd = iso(new Date(today.getTime() + 30 * 864e5));
  const count = async (q: Promise<{ count: number | null; error: { message: string } | null }>) => {
    const r = await q;
    if (r.error) throw new Error(`Bookinger: ${r.error.message}`);
    return r.count ?? 0;
  };
  const [members, units, propRows, subs, users, offers, last30, next30, total, channels] = await Promise.all([
    rows<{ organization_id: string; user_id: string; role: string }[]>(c.from("organization_members").select("organization_id,user_id,role").eq("organization_id", id), "Medlemmer"),
    rows<{ organization_id: string; property_id: string; count: number }[]>(c.from("units").select("organization_id,property_id,count").eq("organization_id", id).eq("is_active", true), "Enheter"),
    rows<{ id: string; name: string; status: string; city: string | null; organization_id: string }[]>(c.from("properties").select("id,name,status,city,organization_id").eq("organization_id", id).neq("status", "archived").order("name"), "Eiendommer"),
    rows<SubRow[]>(c.from("subscriptions").select("*").eq("organization_id", id), "Abonnement"),
    usersById(),
    getPaymentStore().listOffers(id),
    count(c.from("bookings").select("id", { count: "exact", head: true }).eq("organization_id", id).gte("check_in", back).lte("check_in", iso(today))),
    count(c.from("bookings").select("id", { count: "exact", head: true }).eq("organization_id", id).gt("check_in", iso(today)).lte("check_in", fwd)),
    count(c.from("bookings").select("id", { count: "exact", head: true }).eq("organization_id", id)),
    c.from("channel_connections").select("channel,enabled,last_synced_at,last_error").eq("organization_id", id).then((r: { data: unknown; error: unknown }) => (r.error ? [] : (r.data as ChannelRow[]))),
  ]);
  const row = buildRow(org, members, units, propRows, subs[0], users, offers);
  return {
    ...row,
    propertyList: propRows.map((p) => ({
      id: p.id,
      name: p.name,
      status: p.status,
      city: p.city,
      units: units.filter((u) => u.property_id === p.id).reduce((s, u) => s + (u.count ?? 1), 0),
    })),
    bookings: { last30, next30, total },
    channels: groupChannels(channels),
    offers,
  };
}

type ChannelRow = { channel: string; enabled: boolean; last_synced_at: string | null; last_error: string | null };

function groupChannels(rows: ChannelRow[]): CustomerDetail["channels"] {
  const out = new Map<string, CustomerDetail["channels"][number]>();
  for (const r of rows.filter((x) => x.enabled)) {
    const g = out.get(r.channel) ?? { channel: r.channel, count: 0, failing: 0, lastSyncAt: null };
    g.count++;
    if (r.last_error) g.failing++;
    if (r.last_synced_at && (!g.lastSyncAt || r.last_synced_at > g.lastSyncAt)) g.lastSyncAt = r.last_synced_at;
    out.set(r.channel, g);
  }
  return [...out.values()];
}

// ---------- Demo (bare uten Supabase) ----------

function daysAgo(n: number) {
  return new Date(Date.now() - n * 864e5).toISOString();
}

function demoCustomers(): CustomerRow[] {
  const base = (
    id: string,
    name: string,
    country: string,
    units: number,
    properties: number,
    email: string,
    created: number,
    seen: number | null,
    sub: CustomerRow["subscription"],
  ): CustomerRow => ({
    id,
    name,
    slug: id,
    country,
    orgNumber: null,
    email,
    phone: null,
    createdAt: daysAgo(created),
    plan: sub?.plan ?? "trial",
    units,
    properties,
    members: [{ userId: `${id}-u`, email, name: null, role: "owner", lastSignInAt: seen === null ? null : daysAgo(seen), confirmed: seen !== null }],
    ownerEmail: email,
    lastSignInAt: seen === null ? null : daysAgo(seen),
    subscription: sub,
    monthly: monthlyAmount(sub, []),
    demo: true,
  });
  return [
    base("demo-nordic", "Nordic Hosts AS", "NO", 8, 8, "post@nordichosts.example", 3, 0, { plan: "starter", status: "active", units: 3, interval: "month", currentPeriodEnd: daysAgo(-27), cancelAtPeriodEnd: false, offerId: null }),
    base("demo-fjell", "Fjellhytter Utleie", "NO", 2, 2, "kari@fjellhytter.example", 6, 2, { plan: "starter", status: "active", units: 2, interval: "month", currentPeriodEnd: daysAgo(-24), cancelAtPeriodEnd: false, offerId: null }),
    base("demo-sthlm", "Stockholm Stays AB", "SE", 0, 0, "hej@sthlmstays.example", 1, null, null),
  ];
}

function demoDetail(row: CustomerRow): Omit<CustomerDetail, keyof CustomerRow> {
  return {
    propertyList: Array.from({ length: Math.min(row.properties, 8) }, (_, i) => ({ id: `${row.id}-p${i}`, name: `Enhet ${i + 1}`, status: "active", city: row.country === "SE" ? "Stockholm" : "Oslo", units: 1 })),
    bookings: { last30: row.units * 3, next30: row.units * 2, total: row.units * 11 },
    channels: row.units ? [{ channel: "airbnb", count: row.units, failing: 0, lastSyncAt: daysAgo(0) }, { channel: "booking", count: Math.ceil(row.units / 2), failing: 0, lastSyncAt: daysAgo(0) }] : [],
    offers: [],
  };
}
