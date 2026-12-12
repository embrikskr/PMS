import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/LegalPage";

export const metadata: Metadata = { title: "Informasjonskapsler" };

export default function Page() {
  return (
    <LegalPage
      title="Informasjonskapsler"
      updated="12. desember 2026"
      intro="Vi bruker så få informasjonskapsler som mulig. Her er en oversikt over hvilke vi bruker og hvorfor."
      sections={[
        { h: "Nødvendige", p: ["Brukes for innlogging og sikkerhet. Disse kan ikke skrus av."] },
        { h: "Statistikk", p: ["Vi bruker personvernvennlig statistikk uten informasjonskapsler for å se hvilke sider som besøkes."] },
        { h: "Markedsføring", p: ["Vi bruker ikke informasjonskapsler for markedsføring eller sporing på tvers av nettsteder."] },
      ]}
    />
  );
}
