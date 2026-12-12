import { demoAuthAllowed } from "@/lib/demo-mode";
import { isDemoMode } from "@/lib/payments/config";
import { handleError, json, readJson } from "@/lib/payments/http";
import { publicPayment } from "@/lib/payments/public";
import { completeDemoPayment } from "@/lib/payments/service";
import { DEMO_ORG_ID, getPaymentStore } from "@/lib/payments/store";
import { PUBLIC_ACTION, rateLimited } from "@/lib/server/rate-limit";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * Liksom-betaling for demoen. Stengt i ekte drift: krever at ingen betalingsleverandør er satt opp,
 * at demo-innlogging er lov, og at det enten ikke finnes en database eller at betalingen tilhører
 * demo-organisasjonen. En ekte vert uten Stripe skal aldri få bookinger markert som betalt herfra.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const limited = rateLimited(req, { bucket: "payment.demo", ...PUBLIC_ACTION });
  if (limited) return limited;
  try {
    if (!isDemoMode() || !demoAuthAllowed()) return json({ error: "Demomodus er av" }, 404);
    const { id } = await params;
    if (isSupabaseConfigured) {
      const p = await getPaymentStore().getPayment(id);
      if (!p || p.organizationId !== DEMO_ORG_ID) return json({ error: "Demomodus er av" }, 404);
    }
    const { approve } = await readJson<{ approve: boolean }>(req);
    return json(publicPayment(await completeDemoPayment(id, Boolean(approve))));
  } catch (err) {
    return handleError(err);
  }
}
