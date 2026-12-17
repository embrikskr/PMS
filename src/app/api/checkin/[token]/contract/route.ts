import { handleCheckinError, json, readBody } from "@/lib/checkin/http";
import { acceptContract } from "@/lib/checkin/service";

export const runtime = "nodejs";

/** Gjesten godtar kontrakten: { accepted: true, name, version }. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const b = await readBody<{ accepted?: boolean; name?: string; version?: number }>(req);
    const c = await acceptContract(token, { accepted: b.accepted === true, name: b.name ?? "", version: Number(b.version) });
    return json({ acceptedAt: c.contractAcceptedAt, name: c.contractSignedName, version: c.contractVersion });
  } catch (err) {
    return handleCheckinError(err);
  }
}
