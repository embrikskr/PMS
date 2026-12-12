/**
 * Selskapet bak tjenesten. Vises i bunnteksten, vilkår, personvern og databehandleravtale.
 * Fylles inn med miljøvariabler når selskapet og navnet er bestemt. Tomt org.nr. vises ikke.
 */
export const company = {
  /** Produktnavn (arbeidsnavn til endelig navn er valgt). */
  product: process.env.NEXT_PUBLIC_PRODUCT_NAME || "Fjordly",
  /** Juridisk navn, f.eks. "Eksempel AS". */
  legalName: process.env.NEXT_PUBLIC_COMPANY_NAME || "",
  orgNumber: process.env.NEXT_PUBLIC_COMPANY_ORGNR || "",
  address: process.env.NEXT_PUBLIC_COMPANY_ADDRESS || "",
  email: process.env.NEXT_PUBLIC_COMPANY_EMAIL || "",
  privacyEmail: process.env.NEXT_PUBLIC_PRIVACY_EMAIL || process.env.NEXT_PUBLIC_COMPANY_EMAIL || "",
};

/** "Eksempel AS · Org.nr. 123 456 789 MVA", eller tom streng når ikke satt. */
export function companyLine(): string {
  return [company.legalName, company.orgNumber && `Org.nr. ${company.orgNumber}`].filter(Boolean).join(" · ");
}
