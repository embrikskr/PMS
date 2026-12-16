import type { Lead } from "@/lib/leads/store";
import type { CustomerRow } from "./customers";

export interface ActivityItem {
  at: string;
  kind: "lead" | "customer" | "login";
  text: string;
  sub?: string;
  href: string;
}

const KIND: Record<Lead["kind"], string> = { tilgang: "vil bli kunde", tilbud: "ber om tilbud", demo: "vil ha demo", kontakt: "sendte en melding", partner: "vil bli partner" };

/** Hendelser siste `days` dager, nyeste først. Ren funksjon (for tester). */
export function buildActivity(leads: Lead[], customers: CustomerRow[], days = 14, now = Date.now()): ActivityItem[] {
  const since = now - days * 864e5;
  const recent = (iso: string | null): iso is string => Boolean(iso) && new Date(iso as string).getTime() >= since;
  const items: ActivityItem[] = [];
  for (const l of leads) {
    if (!recent(l.createdAt)) continue;
    items.push({
      at: l.createdAt,
      kind: "lead",
      text: `${l.name}${l.company ? ` (${l.company})` : ""} ${KIND[l.kind]}`,
      sub: l.units ? `${l.units} enheter` : undefined,
      href: `/admin/foresporsler?vis=alle#${l.id}`,
    });
  }
  for (const c of customers) {
    if (recent(c.createdAt)) items.push({ at: c.createdAt, kind: "customer", text: `Ny kunde: ${c.name}`, sub: c.ownerEmail ?? undefined, href: `/admin/kunder/${c.id}` });
    for (const m of c.members) {
      if (recent(m.lastSignInAt)) items.push({ at: m.lastSignInAt, kind: "login", text: `${m.name ?? m.email ?? "En bruker"} logget inn`, sub: c.name, href: `/admin/kunder/${c.id}` });
    }
  }
  return items.sort((a, b) => b.at.localeCompare(a.at));
}
