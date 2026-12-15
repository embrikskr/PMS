import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc, UL } from "@/lib/legal/LegalDoc";
import { supplierIdentity } from "@/lib/legal/party";


export default function Doc() {
  const product = company.product;
  return (
    <LegalDoc
      locale="da"
      title="Abonnementsvilkår"
      print
      intro={
        <p>
          Disse vilkår gælder mellem dig som kunde og {supplierIdentity("da")} (»vi«), når du opretter en konto og bruger {product}.
          Du accepterer vilkårene, når du opretter en konto.
        </p>
      }
      sections={[
        {
          h: "Tjenesten",
          body: (
            <>
              <p>
                {product} er et webbaseret system til korttidsudlejning: kalender og bookinger, kanalsynkronisering, indbakke til
                beskeder fra bookingkanaler og direkte booking, bookingside med kortbetaling, opgaver og drift samt AI-assistenten Polaris AI.
              </p>
              <p>
                Tjenesten leveres, som den er til enhver tid. Vi udvikler den løbende og kan ændre eller fjerne funktioner. Fjerner
                vi noget væsentligt, som du bruger, giver vi besked på forhånd. Funktioner mærket »Kommer snart« er ikke en del af aftalen.
              </p>
            </>
          ),
        },
        {
          h: "Konto",
          body: (
            <>
              <p>
                Tjenesten er lavet til udlejningsvirksomhed. Du bekræfter, at du bruger den i forbindelse med udlejning, og at du har
                ret til at indgå aftalen for den virksomhed, du repræsenterer.
              </p>
              <p>
                Du har ansvaret for de brugere, du inviterer, for at loginoplysningerne holdes hemmelige, og for at oplysningerne om
                virksomheden er rigtige. Giv os straks besked, hvis du tror, at nogen har fået adgang til din konto.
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
                  <><strong>Start</strong> (1–3 enheder): 199 DKK pr. enhed pr. måned. Gebyr på direkte booking: 1 %.</>,
                  <><strong>Proff</strong> (3–100 enheder): pris efter aftale. Gebyr på direkte booking: 0,5 %.</>,
                  <><strong>Byrå</strong> (3–500 enheder eller flere): pris efter aftale. Gebyr på direkte booking: 0 %.</>,
                ]}
              />
              <p>
                Priserne er angivet uden moms, som kommer oveni. Alle planer har bookingside. Der findes ingen gratis plan og
                ingen gratis prøveperiode. For Proff og Byrå gælder prisen i det tilbud, du har accepteret.
              </p>
              <p>
                Får du flere enheder, end planen dækker, kontakter vi dig om en plan, der passer.
              </p>
            </>
          ),
        },
        {
          h: "Betaling",
          body: (
            <>
              <p>
                Abonnementet betales med kort, månedsvis forud. Betalingen håndteres af Stripe. Beløbet følger antallet af
                enheder i abonnementet. Tilføjer eller fjerner du enheder, eller skifter du plan, justeres beløbet forholdsmæssigt.
              </p>
              <p>
                Går en betaling ikke igennem, giver vi dig besked på e-mail. Er beløbet stadig ubetalt 14 dage efter beskeden, kan
                vi lukke adgangen, indtil der er betalt. Betalte beløb refunderes ikke, medmindre andet følger af ufravigelig
                lovgivning.
              </p>
            </>
          ),
        },
        {
          h: "Direkte booking og gebyr",
          body: (
            <>
              <p>
                Når en gæst booker og betaler på din bookingside, går betalingen gennem Stripe til din egen Stripe-konto. Vi
                trækker gebyret for din plan (1 %, 0,5 % eller 0 %) af det, gæsten betaler. Stripes kortgebyr kommer oveni
                og går til Stripe. For at modtage betaling skal du acceptere Stripes egne vilkår.
              </p>
              <p>
                Aftalen om opholdet er mellem dig og gæsten. Du er sælger, og du har ansvaret for vilkårene, afbestilling,
                refusion og eventuelle tvister om opkrævninger. Vi er ikke part i aftalen med gæsten.
              </p>
            </>
          ),
        },
        {
          h: "Dit ansvar som udlejer",
          body: (
            <>
              <p>Du har ansvaret for:</p>
              <UL
                items={[
                  "Det indhold, du lægger ind: tekster, billeder, priser, husregler og beskeder. Du skal have ret til at bruge det, og det skal være rigtigt",
                  "At følge de regler, der gælder, hvor du lejer ud, blandt andet krav om registrering eller tilladelse, begrænsninger på korttidsudlejning, brandsikkerhed og forbrugerregler",
                  "Skat og afgifter: skat af lejeindtægt, moms og besøksbidrag eller anden lokal overnatningsafgift, hvor det gælder. Beregninger i tjenesten er hjælpemidler, og du skal selv kontrollere, at de er rigtige for dig",
                  "At følge vilkårene hos de bookingkanaler, du tilslutter",
                  "Personoplysninger om dine gæster. Du er dataansvarlig, se punktet om databeskyttelse",
                ]}
              />
              <p>Tjenesten må ikke bruges til noget ulovligt, til at sende uønsket markedsføring eller på en måde, der skader tjenesten eller andre kunder.</p>
            </>
          ),
        },
        {
          h: "Kanaler og tredjeparter",
          body: (
            <p>
              Tjenesten er afhængig af tredjeparter som bookingkanaler, kanalsynkronisering, betalingsudbyder og låseleverandører. Vi
              styrer ikke dem. Synkronisering med kanaler sker med forsinkelse, og med kalenderlinks (iCal) kan forsinkelsen være
              betydelig. Dobbeltbookinger kan derfor forekomme. Du bør holde øje med advarsler om konflikter og kontrollere din
              kalender.
            </p>
          ),
        },
        {
          h: "AI-assistenten",
          body: (
            <p>
              Polaris AI laver forslag til svar, oversættelser, opsummeringer og priser. På niveauet »Forslag« bliver intet sendt eller
              ændret, uden at du godkender det. På niveauet »Halvautomatisk« kan Polaris AI selv gøre enkle ting inden for de rammer, du
              har sat. AI kan tage fejl. Du har ansvaret for det, der sendes til gæster, og for dine priser, også når Polaris AI har
              lavet forslaget.
            </p>
          ),
        },
        {
          h: "Tilgængelighed og support",
          body: (
            <p>
              Vi arbejder for, at tjenesten er tilgængelig og stabil, men giver ingen garanti for oppetid og ingen
              garanteret svartid på henvendelser. Tjenesten kan være utilgængelig ved vedligeholdelse, fejl eller forhold hos
              underleverandører. Planlagt vedligeholdelse, som kunderne kan mærke, varsler vi om, når vi kan.
            </p>
          ),
        },
        {
          h: "Databeskyttelse",
          body: (
            <p>
              For oplysninger om dine gæster er du dataansvarlig, og vi er databehandler.{" "}
              <A href="/databehandleravtale">Databehandleraftalen</A> er en del af disse vilkår og gælder, fra du tager
              tjenesten i brug. Hvordan vi behandler oplysninger om dig som kunde, står i{" "}
              <A href="/personvern">privatlivspolitikken</A>.
            </p>
          ),
        },
        {
          h: "Rettigheder",
          body: (
            <p>
              Vi ejer tjenesten, softwaren og varemærket. Du får en ikke-eksklusiv ret til at bruge tjenesten, så længe
              abonnementet løber. Du ejer dine data og dit indhold. Vi får kun ret til at bruge det til at levere tjenesten til
              dig.
            </p>
          ),
        },
        {
          h: "Varighed og opsigelse",
          body: (
            <>
              <p>
                Abonnementet løber måned for måned, indtil det opsiges. Du kan opsige når som helst i dashboardet. Opsigelsen
                gælder fra udløbet af den periode, du har betalt for, og du har adgang perioden ud. Har du en særskilt aftale om
                bindingsperiode i et tilbud, gælder den.
              </p>
              <p>
                Vi kan opsige aftalen med 30 dages varsel. Ved væsentlig misligholdelse, som manglende betaling efter varsel eller
                ulovlig brug, kan vi lukke adgangen eller ophæve aftalen straks.
              </p>
              <p>
                Eksportér dine data, før kontoen lukkes. Efter lukningen sletter vi dem som beskrevet i
                databehandleraftalen.
              </p>
            </>
          ),
        },
        {
          h: "Ansvar og ansvarsbegrænsning",
          body: (
            <>
              <p>
                Vi er ikke ansvarlige for indirekte tab, som tabt fortjeneste, tabte bookinger, dobbeltbookinger, tab af data
                eller krav fra gæster og andre tredjeparter. Vi er heller ikke ansvarlige for fejl eller nedetid hos
                bookingkanaler, betalingsudbydere eller andre tredjeparter eller for forhold uden for vores kontrol.
              </p>
              <p>
                Vores samlede ansvar i en tolvmånedersperiode er begrænset til det, du har betalt i abonnement til os i de seneste
                tolv måneder, før kravet opstod. Begrænsningerne gælder ikke ved forsæt eller grov uagtsomhed fra vores side.
              </p>
              <p>
                Du holder os skadesløse for krav fra tredjeparter, som skyldes dit indhold, din udlejning eller brud på disse
                vilkår.
              </p>
            </>
          ),
        },
        {
          h: "Ændringer i vilkår og priser",
          body: (
            <p>
              Vi kan ændre vilkårene og priserne. Ændringer, der er til ulempe for dig, varsles på e-mail til kontoens ejer mindst
              30 dage, før de træder i kraft. Accepterer du ikke ændringen, kan du opsige, før den gælder. Fortsætter du med at bruge
              tjenesten derefter, gælder de nye vilkår. Priser i et accepteret tilbud ændres ikke i en aftalt bindingsperiode.
            </p>
          ),
        },
        {
          h: "Lovvalg og tvister",
          body: (
            <>
              <p>
                Vilkårene er underlagt norsk ret. Tvister skal først søges løst i mindelighed. Lykkes det ikke, afgøres
                tvisten af de almindelige norske domstole med Oslo tingrett (byretten i Oslo) som værneting.
              </p>
              <p>
                Kontakt: <ContactRef locale="da" email={company.email || null} />.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
