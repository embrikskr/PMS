import { exportFilename } from "@/lib/gdpr/export";
import { gdprErrorResponse, jsonDownload } from "@/lib/gdpr/http";
import { exportOrganization, requireGdprContext } from "@/lib/gdpr";

export const dynamic = "force-dynamic";

/** Last ned alle data for organisasjonen (JSON). Bare eier og administrator. */
export async function GET() {
  try {
    const ctx = await requireGdprContext();
    const data = await exportOrganization(ctx);
    return jsonDownload(data, exportFilename("organisasjon", data.organization.slug || "data", new Date()));
  } catch (err) {
    return gdprErrorResponse(err);
  }
}
