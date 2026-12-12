import { getLockStore } from "@/lib/locks/store";
import { reportError } from "@/lib/observability";

/** Leser gjestekoden for bookingen fra smartlås-laget. Bare lesing: lager aldri en kode. */
export async function readDoorCode(orgId: string, bookingId: string | null): Promise<string | null> {
  if (!bookingId) return null;
  try {
    const store = getLockStore();
    const codes = (await store.listCodes(orgId, { bookingId })).filter((c) => c.kind === "guest" && ["setting", "active", "pending"].includes(c.status) && c.code);
    if (codes.length === 0) return null;
    if (codes.length === 1) return codes[0].code;
    const locks = await store.listLocks(orgId);
    return codes.map((c) => `${locks.find((l) => l.id === c.lockId)?.name ?? "Lås"}: ${c.code}`).join(", ");
  } catch (err) {
    void reportError(err, { area: "locks", step: "inbox_door_code" });
    return null;
  }
}
