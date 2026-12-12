import { isDemoMode } from "@/lib/payments/config";
import { handleError, json, readJson } from "@/lib/payments/http";
import { publicPayment } from "@/lib/payments/public";
import { completeDemoPayment } from "@/lib/payments/service";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!isDemoMode()) return json({ error: "Demomodus er av" }, 404);
    const { id } = await params;
    const { approve } = await readJson<{ approve: boolean }>(req);
    return json(publicPayment(await completeDemoPayment(id, Boolean(approve))));
  } catch (err) {
    return handleError(err);
  }
}
