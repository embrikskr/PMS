import { Pill } from "@/components/payments/ui";
import type { CustomerRow } from "@/lib/admin/customers";
import { SUB_STATUS } from "./labels";

/** Abonnementsstatus for en kunde. */
export function SubPill({ c }: { c: Pick<CustomerRow, "subscription"> }) {
  if (!c.subscription) return <Pill>Ikke startet</Pill>;
  const s = SUB_STATUS[c.subscription.status] ?? { label: c.subscription.status, tone: "neutral" as const };
  return <Pill tone={s.tone}>{s.label}</Pill>;
}
