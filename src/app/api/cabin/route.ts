import { requireOpsOrg } from "@/lib/ops/auth";
import { body, handleOpsError, json } from "@/lib/ops/http";
import { adjustWood, CabinError, cabinOverview, runCabinChecks, saveAddon, saveCabinSettings } from "@/lib/cabin/service";
import { getCabinStore } from "@/lib/cabin/store";
import type { Addon, CabinSettings } from "@/lib/cabin/types";

export const runtime = "nodejs";

export async function GET() {
  try {
    // Personale kan se hyttedrift; endringer (POST) er for ledere.
    return json(await cabinOverview((await requireOpsOrg({ permission: "cabin.view" })).orgId));
  } catch (err) {
    return handleOpsError(err);
  }
}

type Action =
  | { action: "settings"; propertyId: string; settings: Partial<CabinSettings> }
  | { action: "addon"; addon: Partial<Addon> & { name: string; price: number } }
  | { action: "deleteAddon"; id: string }
  | { action: "wood"; propertyId: string; delta: number; note?: string }
  | { action: "checks" };

export async function POST(req: Request) {
  try {
    const orgId = (await requireOpsOrg()).orgId;
    const a = await body<Action>(req);
    switch (a.action) {
      case "settings": {
        const { organizationId: _o, propertyId: _p, ...patch } = a.settings ?? {};
        void _o;
        void _p;
        return json(await saveCabinSettings(orgId, a.propertyId, patch));
      }
      case "addon":
        return json(await saveAddon(orgId, a.addon));
      case "deleteAddon":
        await getCabinStore().deleteAddon(orgId, a.id);
        return json({ ok: true });
      case "wood":
        return json(await adjustWood(orgId, a.propertyId, Number(a.delta), "Dashboard", a.note ?? "Justert i dashboardet"));
      case "checks":
        return json(await runCabinChecks(orgId));
      default:
        throw new CabinError("Ukjent handling");
    }
  } catch (err) {
    return handleOpsError(err);
  }
}
