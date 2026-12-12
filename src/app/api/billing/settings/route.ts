import { ORG_ADMIN_ROLES, requireOrganizationId } from "@/lib/payments/auth";
import { handleError, json, readJson } from "@/lib/payments/http";
import { PaymentError } from "@/lib/payments/service";
import { getPaymentStore } from "@/lib/payments/store";
import type { Country } from "@/lib/billing/tax";

const COUNTRIES: Country[] = ["NO", "SE", "DK", "FI"];

export async function GET() {
  try {
    const org = await requireOrganizationId({ permission: "payments.view" });
    const store = getPaymentStore();
    const [account, tax] = await Promise.all([store.getAccount(org), store.getTaxSettings(org, null)]);
    return json({ account, tax });
  } catch (err) {
    return handleError(err);
  }
}

export async function PUT(req: Request) {
  try {
    // Fakturaopplysninger, kontonummer og avgiftsoppsett: bare eier og admin.
    const org = await requireOrganizationId({ write: true, roles: ORG_ADMIN_ROLES });
    const store = getPaymentStore();
    const body = await readJson<{
      legalName?: string;
      orgNumber?: string | null;
      address?: string | null;
      email?: string | null;
      bankAccount?: string | null;
      vippsMsn?: string | null;
      country?: Country;
      vatRegistered?: boolean;
      pricesIncludeVat?: boolean;
      municipalityCode?: string | null;
    }>(req);
    if (body.country && !COUNTRIES.includes(body.country)) throw new PaymentError("Ukjent land");
    if (body.orgNumber && !/^\d{3}\s?\d{3}\s?\d{3}$/.test(body.orgNumber.trim()) && body.country === "NO")
      throw new PaymentError("Org.nr. skal ha 9 siffer");
    if (body.vippsMsn && !/^\d{5,7}$/.test(body.vippsMsn.trim())) throw new PaymentError("Salgsenhetsnummeret (MSN) skal være 5–7 siffer");

    const account = await store.getAccount(org);
    const tax = await store.getTaxSettings(org, null);
    const clean = (v: string | null | undefined, prev: string | null) => (v === undefined ? prev : v?.trim() || null);
    const savedAccount = await store.saveAccount({
      ...account,
      legalName: body.legalName?.trim() || account.legalName,
      orgNumber: clean(body.orgNumber, account.orgNumber),
      address: clean(body.address, account.address),
      email: clean(body.email, account.email),
      bankAccount: clean(body.bankAccount, account.bankAccount),
      vippsMsn: clean(body.vippsMsn, account.vippsMsn),
    });
    const savedTax = await store.saveTaxSettings({
      ...tax,
      propertyId: null,
      country: body.country ?? tax.country,
      vatRegistered: body.vatRegistered ?? tax.vatRegistered,
      pricesIncludeVat: body.pricesIncludeVat ?? tax.pricesIncludeVat,
      municipalityCode: clean(body.municipalityCode, tax.municipalityCode),
    });
    return json({ account: savedAccount, tax: savedTax });
  } catch (err) {
    return handleError(err);
  }
}
