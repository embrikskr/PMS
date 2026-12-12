import { requireOrganizationId } from "@/lib/payments/auth";
import { handleError, json, readJson } from "@/lib/payments/http";
import { requestQuote } from "@/lib/billing/offers";

/** Kunden ber om tilbud (for mer enn 3 enheter). */
export async function POST(req: Request) {
  try {
    const organizationId = await requireOrganizationId();
    const b = await readJson<{ units: number; contactName: string; email: string; phone?: string; message?: string }>(req);
    const q = await requestQuote({
      organizationId,
      units: Number(b.units),
      contactName: String(b.contactName ?? ""),
      email: String(b.email ?? "").trim(),
      phone: b.phone ?? null,
      message: b.message ?? null,
    });
    return json({ request: q }, 201);
  } catch (err) {
    return handleError(err);
  }
}
