import { exportFilename } from "@/lib/gdpr/export";
import { gdprErrorResponse, jsonDownload } from "@/lib/gdpr/http";
import { exportGuest, requireGdprContext } from "@/lib/gdpr";

export const dynamic = "force-dynamic";

/** Last ned alt som er lagret om gjesten (JSON). Bare eier og administrator. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const ctx = await requireGdprContext();
    const data = await exportGuest(ctx, id);
    return jsonDownload(data, exportFilename("gjest", id, new Date()));
  } catch (err) {
    return gdprErrorResponse(err);
  }
}
