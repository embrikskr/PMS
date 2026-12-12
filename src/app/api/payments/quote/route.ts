import { requireOrganizationId } from "@/lib/payments/auth";
import { handleError, json, readJson } from "@/lib/payments/http";
import { getPaymentStore } from "@/lib/payments/store";
import { lodgingTaxRulesFor } from "@/lib/billing/levy-rules";
import { quoteStay, type StayLineInput } from "@/lib/billing/tax";

/** Forhåndsvisning av pris med mva og besøksbidrag, uten å lagre noe. */
export async function POST(req: Request) {
  try {
    const org = await requireOrganizationId({ permission: "bookings.write" });
    const body = await readJson<{ propertyId?: string; checkIn: string; nights: number; lines: StayLineInput[] }>(req);
    const tax = await getPaymentStore().getTaxSettings(org, body.propertyId ?? null);
    return json(
      quoteStay({
        country: tax.country,
        checkIn: body.checkIn,
        nights: body.nights,
        vatRegistered: tax.vatRegistered,
        pricesIncludeVat: tax.pricesIncludeVat,
        municipalityCode: tax.municipalityCode,
        // Vertens egne besøksbidrag-regler, så forhåndsvisningen blir lik det gjesten belastes.
        lodgingTaxRules: await lodgingTaxRulesFor(org, body.checkIn),
        lines: body.lines,
      }),
    );
  } catch (err) {
    return handleError(err);
  }
}
