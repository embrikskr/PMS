import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/LegalPage";

export const metadata: Metadata = { title: "Personvernerklæring" };

export default function Page() {
  return (
    <LegalPage
      title="Personvernerklæring"
      updated="12. desember 2026"
      intro="Denne erklæringen forklarer hvordan Birchstay behandler personopplysninger om deg som besøker nettsiden eller bruker tjenesten, og om gjestene du registrerer i Birchstay."
      sections={[
        { h: "Behandlingsansvarlig", p: ["Birchstay er behandlingsansvarlig for opplysninger om kunder og besøkende. For opplysninger om dine gjester er du behandlingsansvarlig, og Birchstay er databehandler etter databehandleravtalen."] },
        { h: "Hvilke opplysninger vi behandler", p: ["Kontaktinformasjon, innloggingsdata, fakturainformasjon og bruksdata for kunder.", "For gjester: navn, kontaktinformasjon, bookingdetaljer, meldinger og betalingsstatus, slik de kommer fra kanalene eller registreres av deg."] },
        { h: "Formål og rettslig grunnlag", p: ["Vi behandler opplysninger for å levere tjenesten (avtale), for å sende faktura (rettslig forpliktelse) og for å forbedre produktet (berettiget interesse). Markedsføring sendes bare med samtykke."] },
        { h: "Kunstig intelligens", p: ["Los behandler meldinger og bookingdata for å foreslå svar. Behandlingen skjer hos underleverandører i EU eller med tilsvarende garantier. Opplysningene brukes ikke til å trene AI-modeller."] },
        { h: "Lagring og sletting", p: ["Data lagres i EU. Gjestedata slettes eller anonymiseres etter perioden du velger, og senest når avtalen avsluttes, med unntak av det vi må oppbevare etter bokføringsloven."] },
        { h: "Underleverandører", p: ["Vi bruker underleverandører for hosting, e-post, betaling og AI. En oppdatert liste er tilgjengelig på forespørsel."] },
        { h: "Dine rettigheter", p: ["Du har rett til innsyn, retting, sletting, begrensning, dataportabilitet og å protestere. Kontakt personvern@birchstay.com. Du kan også klage til Datatilsynet."] },
      ]}
    />
  );
}
