import { body, handleOpsError, json } from "@/lib/ops/http";
import { placeAddonOrder } from "@/lib/cabin/service";
import { PUBLIC_ACTION, rateLimited } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

/** Offentlig: gjesten bestiller tillegg via signert lenke. Svaret er betalingslenken. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const limited = rateLimited(req, { bucket: "addon.order", ...PUBLIC_ACTION });
  if (limited) return limited;
  try {
    const { token } = await params;
    const { choices } = await body<{ choices: Record<string, number> }>(req);
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(choices ?? {}).slice(0, 30)) if (typeof v === "number") clean[k] = v;
    const { payUrl } = await placeAddonOrder(token, clean);
    return json({ payUrl });
  } catch (err) {
    return handleOpsError(err);
  }
}
