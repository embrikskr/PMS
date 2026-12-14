import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc, UL } from "@/lib/legal/LegalDoc";
import { privacyContact, supplierIdentity, supplierName } from "@/lib/legal/party";


export default function Doc() {
  const name = supplierName();
  const contact = privacyContact();
  return (
    <LegalDoc
      locale="da"
      title="Privatlivspolitik"
      intro={
        <p>
          Her kan du læse, hvordan {company.product} behandler personoplysninger om dig, der besøger hjemmesiden eller har en konto, og
          om de gæster, som vores kunder registrerer i tjenesten.
        </p>
      }
      sections={[
        {
          h: "Hvem har ansvaret",
          body: (
            <>
              <p>
                <strong>Kundekonti og hjemmesiden:</strong> {company.legalName ? supplierIdentity("da") : `Selskabet bag ${company.product}`}{" "}
                er dataansvarlig for oplysninger om kunder, brugere og besøgende.
              </p>
              <p>
                <strong>Gæstedata:</strong> Udlejeren (vores kunde) er dataansvarlig for oplysninger om sine gæster. Vi
                er databehandler og behandler dem kun på kundens vegne efter <A href="/databehandleravtale">databehandleraftalen</A>.
                Er du gæst og har spørgsmål om dine oplysninger, skal du derfor først kontakte den udlejer, du har booket hos.
              </p>
              <p>
                Kontakt os om databeskyttelse: <ContactRef locale="da" email={contact} />.
              </p>
            </>
          ),
        },
        {
          h: "Oplysninger om kunder og brugere",
          body: (
            <>
              <UL
                items={[
                  "Konto: navn, e-mail, adgangskode (gemmes kun som hash), rolle og hvilken organisation du tilhører",
                  "Virksomhed: firmanavn, organisationsnummer, adresse og de udbetalingsoplysninger, du lægger ind",
                  "Abonnement: plan, antal enheder, fakturaer og betalingsstatus. Kortoplysninger ligger hos Stripe, ikke hos os",
                  "Brug af AI-assistenten: antal forespørgsler og forbrug pr. organisation, til omkostningskontrol",
                  "Henvendelser: det, du skriver i kontakt-, demo- og tilbudsformularer",
                  "Tekniske logfiler: IP-adresse, tidspunkt og fejlmeddelelser hos vores driftsleverandører",
                ]}
              />
              <p>
                Grundlaget er aftalen med dig (GDPR art. 6, stk. 1, litra b), bogføringspligten for fakturaer (art. 6, stk. 1, litra c) og vores
                legitime interesse i at svare på henvendelser, holde tjenesten sikker og rette fejl (art. 6, stk. 1, litra f).
              </p>
            </>
          ),
        },
        {
          h: "Oplysninger om gæster",
          body: (
            <>
              <p>På udlejerens vegne gemmer vi det, der kommer fra bookingkanalerne, fra direkte booking, eller som udlejeren selv lægger ind:</p>
              <UL
                items={[
                  "Navn, e-mail, telefon, land og sprog",
                  "Bookinger: datoer, antal gæster, beløb og betalingsstatus",
                  "Beskeder mellem gæst og udlejer",
                  "Udlejerens egne noter og mærker på gæsten",
                  "Dørkoder og tidsrum, når udlejeren bruger smartlås",
                  "Anmeldelser",
                ]}
              />
              <p>Udlejeren bestemmer formålet og har ansvaret for behandlingsgrundlaget, som regel aftalen om opholdet.</p>
            </>
          ),
        },
        {
          h: "AI-assistenten",
          body: (
            <p>
              Når udlejeren bruger AI-assistenten Polaris AI, sendes den aktuelle besked og de nødvendige bookingoplysninger til
              vores AI-leverandør, Anthropic, for at lave et forslag til svar, en oversættelse eller en opsummering. Behandlingen
              kan ske uden for EU/EØS og bygger i så fald på EU-Kommissionens standardkontraktbestemmelser. Efter leverandørens vilkår bruges
              indholdet ikke til at træne AI-modeller. Polaris AI træffer ingen afgørelser med retsvirkning for gæsten.
            </p>
          ),
        },
        {
          h: "Hvem vi deler oplysninger med",
          body: (
            <>
              <p>
                Vi bruger underleverandører til drift, database, betaling, e-mail, kanalsynkronisering og AI. Alle står på{" "}
                <A href="/underleverandorer">listen over underleverandører</A> med formål, hvilke oplysninger de får, og hvor
                behandlingen sker. Nogle bruges kun, når en funktion er slået til.
              </p>
              <p>
                Databasen ligger i EU. Nogle leverandører kan behandle oplysninger uden for EU/EØS. Så bruger vi et gyldigt
                overførselsgrundlag, som EU-Kommissionens standardkontraktbestemmelser. Vi sælger ikke personoplysninger og deler dem
                ikke til markedsføring.
              </p>
            </>
          ),
        },
        {
          h: "Hvor længe vi gemmer oplysningerne",
          body: (
            <UL
              items={[
                "Kundekonto: så længe du er kunde. Når kontoen er lukket, sletter vi dataene senest 90 dage efter, med undtagelserne nedenfor",
                "Gæstedata: så længe udlejeren har en konto, eller indtil udlejeren sletter eller anonymiserer gæsten. Der findes i dag ingen automatisk sletning efter en vis tid",
                "Regnskabsmateriale (fakturaer, bookinger med beløb): fem år efter regnskabsårets udløb, som den norske bogføringslov kræver. Anonymiserede gæster bevares derfor som bookinger og beløb uden navn og kontaktoplysninger",
                "Henvendelser fra formularer: indtil sagen er afsluttet, og op til 12 måneder derefter",
                "Sikkerhedskopier: overskrives efter databaseleverandørens sædvanlige rutine",
              ]}
            />
          ),
        },
        {
          h: "Sletning og eksport af gæstedata",
          body: (
            <p>
              Udlejeren kan selv hente alt, der er gemt om en gæst (som en fil), og slette eller anonymisere gæsten fra
              gæstens side i dashboardet. Kun ejer og administrator kan gøre det, og hver eksport og sletning logges. Ved
              anonymisering fjernes navn, e-mail, telefon, noter og beskedindhold. Bookinger og beløb bevares uden
              personoplysninger af hensyn til regnskabet.
            </p>
          ),
        },
        {
          h: "Sikkerhed",
          body: (
            <p>
              Overførslen er krypteret, databasen er krypteret hos leverandøren, hver kunde ser kun sine egne data, og databasen
              sikkerhedskopieres dagligt hos databaseleverandøren. Mere om foranstaltningerne står i{" "}
              <A href="/databehandleravtale">databehandleraftalen</A>.
            </p>
          ),
        },
        {
          h: "Cookies",
          body: (
            <p>
              Vi sætter kun nødvendige cookies: til login, valgt organisation og sprogvalg. Vi bruger ingen
              analyse- eller sporingsværktøjer og ingen cookies til markedsføring. Se{" "}
              <A href="/informasjonskapsler">oversigten over cookies</A>.
            </p>
          ),
        },
        {
          h: "Dine rettigheder",
          body: (
            <>
              <p>
                Du har ret til indsigt, berigtigelse, sletning, begrænsning, dataportabilitet og til at gøre indsigelse mod behandling, der
                bygger på legitim interesse. Skriv til <ContactRef locale="da" email={contact} />. Vi svarer inden for en måned.
              </p>
              <p>
                Er du gæst hos en af vores kunder, sender du anmodningen til udlejeren. Kommer den til os, sender vi den videre til
                udlejeren.
              </p>
            </>
          ),
        },
        {
          h: "Klage",
          body: (
            <p>
              Mener du, at vi behandler oplysninger i strid med reglerne, vil vi gerne høre fra dig først. Du kan også klage
              til det norske Datatilsynet, se{" "}
              <a href="https://www.datatilsynet.no" className="font-medium text-fjord-700 underline" rel="noreferrer">
                datatilsynet.no
              </a>
              .
            </p>
          ),
        },
        {
          h: "Ændringer",
          body: (
            <p>
              {name} kan opdatere politikken, når tjenesten eller reglerne ændres. Datoen øverst viser den seneste ændring.
              Væsentlige ændringer varsles til kunder på e-mail.
            </p>
          ),
        },
      ]}
    />
  );
}
