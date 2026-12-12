import { ORG_ADMIN_ROLES, requireOrganizationId } from "@/lib/payments/auth";
import { handleError, json, readJson } from "@/lib/payments/http";
import { requestQuote } from "@/lib/billing/offers";
import { internalInbox, sendEmail } from "@/lib/email";
import { appUrl } from "@/lib/payments/config";

/** Kunden ber om tilbud (for mer enn 3 enheter). */
export async function POST(req: Request) {
  try {
    const organizationId = await requireOrganizationId({ write: true, roles: ORG_ADMIN_ROLES });
    const b = await readJson<{ units: number; contactName: string; email: string; phone?: string; message?: string }>(req);
    const q = await requestQuote({
      organizationId,
      units: Number(b.units),
      contactName: String(b.contactName ?? ""),
      email: String(b.email ?? "").trim(),
      phone: b.phone ?? null,
      message: b.message ?? null,
    });
    // Varsle plattformens egen innboks, så forespørselen ikke bare ligger i /admin/tilbud.
    const inbox = internalInbox();
    if (inbox) {
      await sendEmail({
        to: inbox,
        subject: `Forespørsel om tilbud: ${q.units} enheter`,
        text: [`Kontakt: ${q.contactName}, ${q.email}${q.phone ? `, ${q.phone}` : ""}`, `Enheter: ${q.units}`, `Organisasjon: ${q.organizationId}`, q.message ? `\n${q.message}` : "", `\nLag tilbud: ${appUrl()}/admin/tilbud?org=${q.organizationId}&enheter=${q.units}`].join("\n"),
        replyTo: q.email,
        tag: "quote-request",
      });
    }
    return json({ request: q }, 201);
  } catch (err) {
    return handleError(err, "billing");
  }
}
