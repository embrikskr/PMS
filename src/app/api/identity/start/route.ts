import { features } from "@/lib/features";
import { body, handleOpsError, json } from "@/lib/ops/http";
import { startVerification } from "@/lib/identity/service";
import type { IdMethod } from "@/lib/identity/types";

export const runtime = "nodejs";

/** Offentlig: gjesten har valgt BankID/MitID/FTN på /verifiser/[token]. */
export async function POST(req: Request) {
  if (!features.idCheck) return Response.json({ error: "ID-sjekk er slått av" }, { status: 404 });
  try {
    const { token, method } = await body<{ token: string; method: IdMethod }>(req);
    return json(await startVerification(String(token ?? ""), method));
  } catch (err) {
    return handleOpsError(err);
  }
}
