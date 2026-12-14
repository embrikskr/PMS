import type { Metadata } from "next";
import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc, UL } from "@/lib/legal/LegalDoc";
import { supplierIdentity } from "@/lib/legal/party";

export const metadata: Metadata = { title: "Vilkår" };

export default function Page() {
  const product = company.product;
  return (
    <LegalDoc
      title="Abonnementsvilkår"
      print
      intro={
        <p>
          Disse vilkårene gjelder mellom deg som kunde og {supplierIdentity()} («vi») når du oppretter konto og bruker {product}.
          Du godtar vilkårene når du oppretter konto.
        </p>
      }
      sections={[
        {
          h: "Tjenesten",
          body: (
            <>
              <p>
                {product} er et nettbasert system for korttidsutleie: kalender og bookinger, kanalsynk, innboks for meldinger fra
                bookingkanaler og direktebooking, bookingside med kortbetaling, oppgaver og drift, og AI-assistenten LosAI.
              </p>
              <p>
                Tjenesten leveres slik den er til enhver tid. Vi utvikler den videre og kan endre eller fjerne funksjoner. Fjerner
                vi noe vesentlig du bruker, varsler vi på forhånd. Funksjoner merket «Kommer snart» er ikke en del av avtalen.
              </p>
            </>
          ),
        },
        {
          h: "Konto",
          body: (
            <>
              <p>
                Tjenesten er laget for utleievirksomhet. Du bekrefter at du bruker den i forbindelse med utleie, og at du har
                rett til å inngå avtalen for virksomheten du representerer.
              </p>
              <p>
                Du har ansvar for brukerne du inviterer, for at innloggingen holdes hemmelig, og for at opplysningene om
                virksomheten er riktige. Si fra straks hvis du tror noen har fått tilgang til kontoen din.
              </p>
            </>
          ),
        },
        {
          h: "Planer og priser",
          body: (
            <>
              <UL
                items={[
                  <><strong>Start</strong> (1–3 enheter): 149 kr per enhet per måned. Gebyr på direktebooking: 1 %.</>,
                  <><strong>Proff</strong> (3–100 enheter): pris etter avtale. Gebyr på direktebooking: 0,5 %.</>,
                  <><strong>Byrå</strong> (3–500 enheter eller flere): pris etter avtale. Gebyr på direktebooking: 0 %.</>,
                ]}
              />
              <p>
                Prisene er oppgitt uten merverdiavgift, som kommer i tillegg. Alle planer har bookingside. Det finnes ingen
                gratis plan og ingen gratis prøveperiode. For Proff og Byrå gjelder prisen i tilbudet du har godtatt.
              </p>
              <p>
                Får du flere enheter enn planen dekker, tar vi kontakt om en plan som passer.
              </p>
            </>
          ),
        },
        {
          h: "Betaling",
          body: (
            <>
              <p>
                Abonnementet betales med kort, månedlig på forskudd. Betalingen håndteres av Stripe. Beløpet følger antall
                enheter i abonnementet. Legger du til eller fjerner enheter, eller bytter plan, justeres beløpet forholdsmessig.
              </p>
              <p>
                Går en betaling ikke gjennom, varsler vi deg på e-post. Er beløpet fortsatt ubetalt 14 dager etter varselet, kan
                vi stenge tilgangen til det er betalt. Betalte beløp refunderes ikke, med mindre noe annet følger av ufravikelig
                lov.
              </p>
            </>
          ),
        },
        {
          h: "Direktebooking og gebyr",
          body: (
            <>
              <p>
                Når en gjest booker og betaler på bookingsiden din, går betalingen gjennom Stripe til din egen Stripe-konto. Vi
                trekker gebyret for planen din (1 %, 0,5 % eller 0 %) av det gjesten betaler. Stripes kortgebyr kommer i
                tillegg og går til Stripe. For å ta imot betaling må du godta Stripes egne vilkår.
              </p>
              <p>
                Avtalen om oppholdet er mellom deg og gjesten. Du er selger, og du har ansvaret for vilkårene, avbestilling,
                refusjon og eventuelle tvister om belastninger. Vi er ikke part i avtalen med gjesten.
              </p>
            </>
          ),
        },
        {
          h: "Ditt ansvar som utleier",
          body: (
            <>
              <p>Du har ansvar for:</p>
              <UL
                items={[
                  "Innholdet du legger inn: tekster, bilder, priser, husregler og meldinger. Du må ha rett til å bruke det, og det må være riktig",
                  "Å følge reglene som gjelder der du leier ut, blant annet krav om registrering eller tillatelse, begrensninger på korttidsutleie, brannsikkerhet og forbrukerregler",
                  "Skatt og avgifter: skatt på utleieinntekt, merverdiavgift og besøksbidrag eller annen lokal overnattingsavgift der det gjelder. Beregninger i tjenesten er hjelpemidler, og du må selv kontrollere at de er riktige for deg",
                  "Å følge vilkårene til bookingkanalene du kobler til",
                  "Personopplysninger om gjestene dine. Du er behandlingsansvarlig, se punktet om personvern",
                ]}
              />
              <p>Tjenesten skal ikke brukes til noe ulovlig, til å sende uønsket markedsføring eller på en måte som skader tjenesten eller andre kunder.</p>
            </>
          ),
        },
        {
          h: "Kanaler og tredjeparter",
          body: (
            <p>
              Tjenesten er avhengig av tredjeparter, som bookingkanaler, kanalsynk, betalingsleverandør og låsleverandører. Vi
              styrer ikke dem. Synk mot kanaler skjer med forsinkelse, og med kalenderlenker (iCal) kan forsinkelsen være
              betydelig. Dobbeltbookinger kan derfor skje. Du bør følge med på varsler om konflikter og kontrollere kalenderen
              din.
            </p>
          ),
        },
        {
          h: "AI-assistenten",
          body: (
            <p>
              LosAI lager forslag til svar, oversettelser, oppsummeringer og priser. På nivået «Forslag» sendes eller endres
              ingenting uten at du godkjenner det. På nivået «Halvautomatisk» kan LosAI gjøre enkle ting selv, innenfor rammene du
              har satt. AI kan ta feil. Du har ansvaret for det som sendes til gjester og for prisene dine, også når LosAI har
              laget forslaget.
            </p>
          ),
        },
        {
          h: "Tilgjengelighet og support",
          body: (
            <p>
              Vi arbeider for at tjenesten skal være tilgjengelig og stabil, men gir ingen garanti for oppetid og ingen
              garantert svartid på henvendelser. Tjenesten kan være utilgjengelig ved vedlikehold, feil eller forhold hos
              underleverandører. Planlagt vedlikehold som merkes for kundene, varsler vi om når vi kan.
            </p>
          ),
        },
        {
          h: "Personvern",
          body: (
            <p>
              For opplysninger om gjestene dine er du behandlingsansvarlig og vi databehandler.{" "}
              <A href="/databehandleravtale">Databehandleravtalen</A> er en del av disse vilkårene og gjelder fra du tar
              tjenesten i bruk. Hvordan vi behandler opplysninger om deg som kunde, står i{" "}
              <A href="/personvern">personvernerklæringen</A>.
            </p>
          ),
        },
        {
          h: "Rettigheter",
          body: (
            <p>
              Vi eier tjenesten, programvaren og merkevaren. Du får en ikke-eksklusiv rett til å bruke tjenesten så lenge
              abonnementet løper. Du eier dataene og innholdet ditt. Vi får bare rett til å bruke det for å levere tjenesten til
              deg.
            </p>
          ),
        },
        {
          h: "Varighet og oppsigelse",
          body: (
            <>
              <p>
                Abonnementet løper måned for måned til det sies opp. Du kan si opp når som helst i dashbordet. Oppsigelsen
                gjelder fra utløpet av perioden du har betalt for, og du har tilgang ut den perioden. Har du en egen avtale om
                bindingstid i et tilbud, gjelder den.
              </p>
              <p>
                Vi kan si opp avtalen med 30 dagers varsel. Ved vesentlig mislighold, som manglende betaling etter varsel eller
                ulovlig bruk, kan vi stenge tilgangen eller heve avtalen straks.
              </p>
              <p>
                Eksporter dataene dine før kontoen avsluttes. Etter avslutning sletter vi dem som beskrevet i
                databehandleravtalen.
              </p>
            </>
          ),
        },
        {
          h: "Ansvar og ansvarsbegrensning",
          body: (
            <>
              <p>
                Vi er ikke ansvarlige for indirekte tap, som tapt fortjeneste, tapte bookinger, dobbeltbookinger, tap av data
                eller krav fra gjester og andre tredjeparter. Vi er heller ikke ansvarlige for feil eller nedetid hos
                bookingkanaler, betalingsleverandører eller andre tredjeparter, eller for forhold utenfor vår kontroll.
              </p>
              <p>
                Vårt samlede ansvar i en tolvmånedersperiode er begrenset til det du har betalt i abonnement til oss de siste
                tolv månedene før kravet oppsto. Begrensningene gjelder ikke ved forsett eller grov uaktsomhet fra vår side.
              </p>
              <p>
                Du holder oss skadesløse for krav fra tredjeparter som skyldes innholdet ditt, utleien din eller brudd på disse
                vilkårene.
              </p>
            </>
          ),
        },
        {
          h: "Endringer i vilkår og priser",
          body: (
            <p>
              Vi kan endre vilkårene og prisene. Endringer som er til ulempe for deg, varsles på e-post til kontoens eier minst
              30 dager før de trer i kraft. Godtar du ikke endringen, kan du si opp før den gjelder. Fortsetter du å bruke
              tjenesten etter det, gjelder de nye vilkårene. Priser i et godtatt tilbud endres ikke i en avtalt bindingstid.
            </p>
          ),
        },
        {
          h: "Lovvalg og tvister",
          body: (
            <>
              <p>
                Vilkårene reguleres av norsk rett. Tvister skal først søkes løst i minnelighet. Fører det ikke frem, avgjøres
                tvisten av de alminnelige domstolene med Oslo tingrett som verneting.
              </p>
              <p>
                Kontakt: <ContactRef email={company.email || null} />.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
