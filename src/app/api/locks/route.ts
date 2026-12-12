import { requireOrganizationId } from "@/lib/payments/auth";
import { body, handleOpsError, json } from "@/lib/ops/http";
import { assignLock, createManualCode, importLocks, lockOverview, LockError, revokeCode, syncLockCodes, updateLockSettings } from "@/lib/locks/service";
import type { LockProviderId, LockSettings } from "@/lib/locks/types";

export const runtime = "nodejs";

export async function GET() {
  try {
    return json(await lockOverview(await requireOrganizationId()));
  } catch (err) {
    return handleOpsError(err);
  }
}

type Action =
  | { action: "sync" }
  | { action: "import"; provider: LockProviderId }
  | { action: "assign"; lockId: string; propertyId: string | null }
  | { action: "settings"; settings: Partial<LockSettings> }
  | { action: "code"; lockId: string; name: string; startsAt: string; endsAt: string; code?: string }
  | { action: "revoke"; codeId: string };

export async function POST(req: Request) {
  try {
    const orgId = await requireOrganizationId();
    const a = await body<Action>(req);
    switch (a.action) {
      case "sync":
        return json(await syncLockCodes(orgId));
      case "import":
        if (a.provider !== "seam" && a.provider !== "nuki") throw new LockError("Ukjent leverandør");
        return json(await importLocks(orgId, a.provider));
      case "assign":
        return json(await assignLock(orgId, a.lockId, a.propertyId || null));
      case "settings": {
        const { autoCodes, horizonDays, earlyMinutes, lateMinutes, cleanerCodes } = a.settings ?? {};
        return json(await updateLockSettings(orgId, { autoCodes, horizonDays, earlyMinutes, lateMinutes, cleanerCodes }));
      }
      case "code":
        return json(await createManualCode(orgId, a));
      case "revoke":
        return json(await revokeCode(orgId, a.codeId));
      default:
        throw new LockError("Ukjent handling");
    }
  } catch (err) {
    return handleOpsError(err);
  }
}
