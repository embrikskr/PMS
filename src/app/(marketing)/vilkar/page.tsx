import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/LegalPage";

export const metadata: Metadata = { title: "Vilkår for bruk" };

export default function Page() {
  return (
    <LegalPage
      title="Vilkår for bruk"
      updated="12. desember 2026"
      intro="Disse vilkårene gjelder når du oppretter konto og bruker Birchstay. Ved å opprette en konto godtar du vilkårene."
      sections={[
        { h: "Tjenesten", p: ["Birchstay er et skybasert system for å administrere korttidsutleie, inkludert kanalstyring, kommunikasjon, betaling og drift."] },
        { h: "Konto og ansvar", p: ["Du er ansvarlig for at opplysningene du legger inn er riktige, og for at bruken av tjenesten følger lover og regler, inkludert kanalenes egne vilkår."] },
        { h: "Prøveperiode og betaling", p: ["Nye kunder får 30 dager gratis. Deretter faktureres abonnementet månedlig eller årlig på forskudd. Priser oppgis eks. mva."] },
        { h: "Oppsigelse", p: ["Månedlige abonnement kan sies opp når som helst med virkning fra neste periode. Årlige abonnement løper ut perioden."] },
        { h: "Tilgjengelighet", p: ["Vi tilstreber høy oppetid, men kan ikke garantere at tjenesten alltid er tilgjengelig. Planlagt vedlikehold varsles på forhånd."] },
        { h: "Ansvarsbegrensning", p: ["Birchstay er ikke ansvarlig for indirekte tap, som tapt fortjeneste eller dobbeltbookinger som skyldes forsinkelser hos kanalene."] },
        { h: "Lovvalg", p: ["Vilkårene reguleres av norsk rett, med Oslo tingrett som verneting."] },
      ]}
    />
  );
}
