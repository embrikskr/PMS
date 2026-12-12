import { requireOrganizationIdForPage } from "@/lib/payments/auth";
import { lockOverview } from "@/lib/locks/service";
import { codeRuleText } from "@/lib/locks/service";
import * as source from "@/lib/ops/source";
import { LocksView, type CodeRow, type LockRow } from "./LocksView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Smartlås" };

export default async function SmartLocksPage() {
  const orgId = await requireOrganizationIdForPage();
  const [o, properties, bookings] = await Promise.all([lockOverview(orgId), source.listProperties(orgId), source.listBookings(orgId)]);
  const guests = new Map<string, string>();
  await Promise.all(
    bookings.map(async (b) => {
      const g = await source.getGuest(orgId, b.guestId);
      if (g) guests.set(b.id, g.name);
    }),
  );
  const locks: LockRow[] = o.locks.map((l) => ({
    id: l.id,
    name: l.name,
    brand: l.brand,
    provider: l.provider,
    propertyId: l.propertyId,
    online: l.online,
    battery: l.battery,
    offlineCodes: l.offlineCodes,
    rule: codeRuleText(l),
  }));
  const now = Date.now();
  const codes: CodeRow[] = o.codes
    .filter((c) => c.status !== "removed" && !(c.status === "expired" && now - new Date(c.endsAt).getTime() > 3 * 86400000))
    .map((c) => {
      const b = c.bookingId ? bookings.find((x) => x.id === c.bookingId) : null;
      return {
        id: c.id,
        lockId: c.lockId,
        kind: c.kind,
        name: c.name,
        code: c.code,
        startsAt: c.startsAt,
        endsAt: c.endsAt,
        status: c.status,
        error: c.error,
        sentAt: c.sentAt,
        booking: b ? { id: b.id, code: b.code, guest: guests.get(b.id) ?? "" } : null,
      };
    });
  return (
    <LocksView
      locks={locks}
      codes={codes}
      settings={o.settings}
      providers={o.providers}
      properties={properties.map((p) => ({ id: p.id, name: p.nickname || p.name, lockType: p.lockType }))}
    />
  );
}
