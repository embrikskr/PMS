import type { Metadata } from "next";
import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc, UL } from "@/lib/legal/LegalDoc";
import { privacyContact, supplierIdentity, supplierName } from "@/lib/legal/party";

export const metadata: Metadata = { title: "Personvernerklæring" };

export default function Page() {
  const name = supplierName();
  const contact = privacyContact();
  return (
    <LegalDoc
      title="Personvernerklæring"
      intro={
        <p>
          Her står det hvordan {company.product} behandler personopplysninger om deg som besøker nettsiden eller har konto, og
          om gjestene som kundene våre registrerer i tjenesten.
        </p>
      }
      sections={[
        {
          h: "Hvem som har ansvaret",
          body: (
            <>
              <p>
                <strong>Kundekontoer og nettsiden:</strong> {company.legalName ? supplierIdentity() : `Selskapet bak ${company.product}`}{" "}
                er behandlingsansvarlig for opplysninger om kunder, brukere og besøkende.
              </p>
              <p>
                <strong>Gjestedata:</strong> Utleieren (kunden vår) er behandlingsansvarlig for opplysninger om sine gjester. Vi
                er databehandler og behandler dem bare på kundens vegne, etter <A href="/databehandleravtale">databehandleravtalen</A>.
                Er du gjest og har spørsmål om dine opplysninger, skal du derfor først kontakte utleieren du har booket hos.
              </p>
              <p>
                Kontakt oss om personvern: <ContactRef email={contact} />.
              </p>
            </>
          ),
        },
        {
          h: "Opplysninger om kunder og brukere",
          body: (
            <>
              <UL
                items={[
                  "Konto: navn, e-post, passord (lagres bare som hash), rolle og hvilken organisasjon du tilhører",
                  "Virksomhet: firmanavn, organisasjonsnummer, adresse og utbetalingsopplysninger du legger inn",
                  "Abonnement: plan, antall enheter, fakturaer og betalingsstatus. Kortopplysninger ligger hos Stripe, ikke hos oss",
                  "Bruk av AI-assistenten: antall forespørsler og forbruk per organisasjon, til kostnadskontroll",
                  "Henvendelser: det du skriver i kontakt-, demo- og tilbudsskjema",
                  "Tekniske logger: IP-adresse, tidspunkt og feilmeldinger hos driftsleverandørene våre",
                ]}
              />
              <p>
                Grunnlaget er avtalen med deg (GDPR art. 6 nr. 1 b), bokføringsplikten for fakturaer (art. 6 nr. 1 c) og vår
                berettigede interesse i å svare på henvendelser, holde tjenesten sikker og rette feil (art. 6 nr. 1 f).
              </p>
            </>
          ),
        },
        {
          h: "Opplysninger om gjester",
          body: (
            <>
              <p>På vegne av utleieren lagrer vi det som kommer fra bookingkanalene, fra direktebooking, eller som utleieren selv legger inn:</p>
              <UL
                items={[
                  "Navn, e-post, telefon, land og språk",
                  "Bookinger: datoer, antall gjester, beløp og betalingsstatus",
                  "Meldinger mellom gjest og utleier",
                  "Utleierens egne notater og merker på gjesten",
                  "Dørkoder og tidsrom når utleieren bruker smartlås",
                  "Anmeldelser",
                ]}
              />
              <p>Utleieren bestemmer formålet og har ansvaret for det rettslige grunnlaget, som regel avtalen om oppholdet.</p>
            </>
          ),
        },
        {
          h: "AI-assistenten",
          body: (
            <p>
              Når utleieren bruker AI-assistenten LosAI, sendes den aktuelle meldingen og nødvendige bookingopplysninger til
              AI-leverandøren vår, Anthropic, for å lage et forslag til svar, en oversettelse eller en oppsummering. Behandlingen
              kan skje utenfor EU/EØS og bygger da på EUs standard personvernbestemmelser. Etter leverandørens vilkår brukes
              ikke innholdet til å trene AI-modeller. LosAI tar ingen avgjørelser med rettslig virkning for gjesten.
            </p>
          ),
        },
        {
          h: "Hvem vi deler opplysninger med",
          body: (
            <>
              <p>
                Vi bruker underleverandører til drift, database, betaling, e-post, kanalsynk og AI. Alle står på{" "}
                <A href="/underleverandorer">listen over underleverandører</A>, med formål, hvilke opplysninger de får og hvor
                behandlingen skjer. Noen brukes bare når en funksjon er slått på.
              </p>
              <p>
                Databasen ligger i EU. Noen leverandører kan behandle opplysninger utenfor EU/EØS. Da bruker vi gyldig
                overføringsgrunnlag, som EUs standard personvernbestemmelser. Vi selger ikke personopplysninger og deler dem
                ikke for markedsføring.
              </p>
            </>
          ),
        },
        {
          h: "Hvor lenge vi lagrer",
          body: (
            <UL
              items={[
                "Kundekonto: så lenge du er kunde. Etter avsluttet konto sletter vi dataene senest 90 dager senere, med unntakene under",
                "Gjestedata: så lenge utleieren har konto, eller til utleieren sletter eller anonymiserer gjesten. Det finnes ingen automatisk sletting etter en viss tid i dag",
                "Regnskapsmateriale (fakturaer, bookinger med beløp): fem år etter regnskapsårets slutt, slik bokføringsloven krever. Anonymiserte gjester beholdes derfor som bookinger og beløp uten navn og kontaktopplysninger",
                "Henvendelser fra skjema: til saken er avsluttet, og inntil 12 måneder etterpå",
                "Sikkerhetskopier: overskrives etter databaseleverandørens vanlige rutine",
              ]}
            />
          ),
        },
        {
          h: "Sletting og eksport av gjestedata",
          body: (
            <p>
              Utleieren kan selv hente ut alt som er lagret om en gjest (som en fil), og slette eller anonymisere gjesten, fra
              gjestens side i dashbordet. Bare eier og administrator kan gjøre det, og hver eksport og sletting logges. Ved
              anonymisering fjernes navn, e-post, telefon, notater og meldingsinnhold. Bookinger og beløp beholdes uten
              personopplysninger av hensyn til regnskapet.
            </p>
          ),
        },
        {
          h: "Sikkerhet",
          body: (
            <p>
              Overføring er kryptert, databasen er kryptert hos leverandøren, hver kunde ser bare egne data, og databasen
              sikkerhetskopieres daglig hos databaseleverandøren. Mer om tiltakene står i{" "}
              <A href="/databehandleravtale">databehandleravtalen</A>.
            </p>
          ),
        },
        {
          h: "Informasjonskapsler",
          body: (
            <p>
              Vi setter bare nødvendige informasjonskapsler: for innlogging, valgt organisasjon og språkvalg. Vi bruker ikke
              analyse- eller sporingsverktøy og ingen informasjonskapsler for markedsføring. Se{" "}
              <A href="/informasjonskapsler">oversikten over informasjonskapsler</A>.
            </p>
          ),
        },
        {
          h: "Dine rettigheter",
          body: (
            <>
              <p>
                Du har rett til innsyn, retting, sletting, begrensning, dataportabilitet og til å protestere mot behandling som
                bygger på berettiget interesse. Skriv til <ContactRef email={contact} />. Vi svarer innen én måned.
              </p>
              <p>
                Er du gjest hos en av kundene våre, sender du kravet til utleieren. Kommer det til oss, sender vi det videre til
                utleieren.
              </p>
            </>
          ),
        },
        {
          h: "Klage",
          body: (
            <p>
              Mener du at vi behandler opplysninger i strid med regelverket, vil vi gjerne høre fra deg først. Du kan også klage
              til Datatilsynet, se{" "}
              <a href="https://www.datatilsynet.no" className="font-medium text-fjord-700 underline" rel="noreferrer">
                datatilsynet.no
              </a>
              .
            </p>
          ),
        },
        {
          h: "Endringer",
          body: (
            <p>
              {name} kan oppdatere erklæringen når tjenesten eller regelverket endres. Datoen øverst viser siste endring.
              Vesentlige endringer varsles til kunder på e-post.
            </p>
          ),
        },
      ]}
    />
  );
}
