import { requirePlatformAdmin } from "@/lib/billing/admin";
import { createOffer, type CreateOfferInput } from "@/lib/billing/offers";
import { handleError, json, readJson } from "@/lib/payments/http";
import { getPaymentStore } from "@/lib/payments/store";

export async function GET(req: Request) {
  try {
    await requirePlatformAdmin(req);
    const org = new URL(req.url).searchParams.get("organizationId") ?? undefined;
    return json({ offers: await getPaymentStore().listOffers(org) });
  } catch (err) {
    return handleError(err, "billing");
  }
}

/** Northguest-admin lager et tilbud med egen pris til en bedrift. Beløp i øre ekskl. mva. */
export async function POST(req: Request) {
  try {
    const admin = await requirePlatformAdmin(req);
    const body = await readJson<CreateOfferInput>(req);
    const offer = await createOffer({ ...body, createdBy: admin.id });
    return json({ offer }, 201);
  } catch (err) {
    return handleError(err, "billing");
  }
}
