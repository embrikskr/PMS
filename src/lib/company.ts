/**
 * Selskapet bak tjenesten. Vises i bunnteksten, vilkår, personvern og databehandleravtale.
 * Selskapet er EM Solutions AS. Org.nr. og adresse står som standard her; e-post fylles inn med miljøvariabel.
 */
export const company = {
  /** Produktnavn (arbeidsnavn til endelig navn er valgt). */
  product: process.env.NEXT_PUBLIC_PRODUCT_NAME || "Northguest",
  /** Selskapet som står bak tjenesten og er avtalepart. */
  legalName: process.env.NEXT_PUBLIC_COMPANY_NAME || "EM Solutions AS",
  orgNumber: process.env.NEXT_PUBLIC_COMPANY_ORGNR || "938 768 536",
  address: process.env.NEXT_PUBLIC_COMPANY_ADDRESS || "Lade alle 42 F, 7040 Trondheim",
  email: process.env.NEXT_PUBLIC_COMPANY_EMAIL || "",
  privacyEmail: process.env.NEXT_PUBLIC_PRIVACY_EMAIL || process.env.NEXT_PUBLIC_COMPANY_EMAIL || "",
};

/** "Eksempel AS · Org.nr. 123 456 789 MVA", eller tom streng når ikke satt. */
export function companyLine(): string {
  return [company.legalName, company.orgNumber && `Org.nr. ${company.orgNumber}`].filter(Boolean).join(" · ");
}
