import { handleCheckinError, json, readBody } from "@/lib/checkin/http";
import { completeDemoId } from "@/lib/checkin/service";

export const runtime = "nodejs";

/** Bare uten Stripe-nøkkel, lokalt: godkjenn eller avvis ID-sjekken. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const b = await readBody<{ approve?: boolean }>(req);
    await completeDemoId(token, b.approve === true);
    return json({ ok: true });
  } catch (err) {
    return handleCheckinError(err);
  }
}
