import { body, handleOpsError, json } from "@/lib/ops/http";
import { completeDemoVerification } from "@/lib/identity/service";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { token, state, approve } = await body<{ token: string; state: string; approve: boolean }>(req);
    const v = await completeDemoVerification(String(token), String(state), Boolean(approve));
    return json({ status: v.status });
  } catch (err) {
    return handleOpsError(err);
  }
}
