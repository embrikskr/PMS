import { body, handleOpsError, json } from "@/lib/ops/http";
import { applyStaffAction, staffSession, StaffError, type StaffAction } from "@/lib/staff/service";

export const runtime = "nodejs";

/** Renholder-appen: handlinger på en oppgave. Tilgang med den personlige lenken (t). */
export async function POST(req: Request, { params }: { params: Promise<{ taskId: string }> }) {
  try {
    const { taskId } = await params;
    const { t, action } = await body<{ t: string; action: StaffAction }>(req);
    const s = staffSession(t);
    if (!s) throw new StaffError("Lenken er ugyldig eller utløpt. Be om en ny.", 401);
    return json(await applyStaffAction(s, taskId, action));
  } catch (err) {
    return handleOpsError(err);
  }
}
