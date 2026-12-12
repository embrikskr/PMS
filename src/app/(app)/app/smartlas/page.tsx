import { KeyRound } from "lucide-react";
import { Card, PageHeader } from "@/components/app/ui";
import { requireOpsOrgForPage } from "@/lib/ops/auth";
import { LOCK_PROVIDERS } from "@/lib/locks/providers";
import { getLockStore } from "@/lib/locks/store";
import { lockOverview } from "@/lib/locks/service";
import { codeRuleText } from "@/lib/locks/service";
import * as source from "@/lib/ops/source";
import { LocksView, type CodeRow, type LockRow } from "./LocksView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Smartlås" };

export default async function SmartLocksPage() {
  const { orgId, demo } = await requireOpsOrgForPage();
  // Ekte organisasjoner uten låsleverandør: si det som det er, ingen demolåser eller oppdiktede koder.
  const anyProvider = LOCK_PROVIDERS.seam.configured() || LOCK_PROVIDERS.nuki.configured();
  if (!demo && !anyProvider && (await getLockStore().listLocks(orgId)).length === 0) return <NotSetUp />;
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
      properties={properties.map((p) => ({ id: p.id, name: p.nickname || p.name, lockType: demo ? p.lockType : "" }))}
    />
  );
}

function NotSetUp() {
  return (
    <div>
      <PageHeader title="Smartlås" />
      <Card className="max-w-2xl p-6">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-sand-100 p-2 text-fjord-600">
            <KeyRound className="h-5 w-5" />
          </div>
          <div className="text-sm">
            <p className="text-base font-semibold text-ink">Smartlås er ikke satt opp</p>
            <p className="mt-1 text-muted">Ingen låsleverandør er koblet til, så det lages ingen dørkoder. Dette trengs:</p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted">
              <li>
                En konto hos Seam (Yale Doorman, igloohome, Nuki, August, Schlage, TTLock) med API-nøkkel i <code className="rounded bg-sand-100 px-1">SEAM_API_KEY</code>, eller
              </li>
              <li>
                en Nuki Web-konto med API-token i <code className="rounded bg-sand-100 px-1">NUKI_API_TOKEN</code>.
              </li>
              <li>Nøkkelen legges inn på serveren. Etterpå henter du låsene her og kobler dem til eiendommene.</li>
            </ul>
            <p className="mt-3 text-muted">Når det er på plass får hver gjest sin egen kode som bare virker under oppholdet, og vaskeren en egen kode mellom utsjekk og neste innsjekk.</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
