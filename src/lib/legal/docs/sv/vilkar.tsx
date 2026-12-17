import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc, UL } from "@/lib/legal/LegalDoc";
import { supplierIdentity } from "@/lib/legal/party";


export default function Doc() {
  const product = company.product;
  return (
    <LegalDoc
      locale="sv"
      title="Abonnemangsvillkor"
      print
      intro={
        <p>
          De här villkoren gäller mellan dig som kund och {supplierIdentity("sv")} (”vi”) när du skapar ett konto och använder {product}.
          Du godkänner villkoren när du skapar kontot.
        </p>
      }
      sections={[
        {
          h: "Tjänsten",
          body: (
            <>
              <p>
                {product} är ett webbaserat system för korttidsuthyrning: kalender och bokningar, kanalsynk, inkorg för meddelanden från
                bokningskanaler och direktbokning, bokningssida med kortbetalning, uppgifter och drift samt AI-assistenten Polaris AI.
              </p>
              <p>
                Tjänsten levereras i det skick den har vid var tid. Vi vidareutvecklar den och kan ändra eller ta bort funktioner. Tar
                vi bort något väsentligt som du använder meddelar vi det i förväg. Funktioner märkta ”Kommer snart” ingår inte i avtalet.
              </p>
            </>
          ),
        },
        {
          h: "Konto",
          body: (
            <>
              <p>
                Tjänsten är gjord för uthyrningsverksamhet. Du bekräftar att du använder den i samband med uthyrning och att du har
                rätt att ingå avtalet för den verksamhet du företräder.
              </p>
              <p>
                Du ansvarar för de användare du bjuder in, för att inloggningsuppgifterna hålls hemliga och för att uppgifterna om
                verksamheten är riktiga. Meddela oss genast om du tror att någon har fått åtkomst till ditt konto.
              </p>
            </>
          ),
        },
        {
          h: "Planer och priser",
          body: (
            <>
              <UL
                items={[
                  <><strong>Start</strong> (1–3 enheter): 299 SEK per enhet och månad. Avgift på direktbokning: 2 %.</>,
                  <><strong>Proff</strong> (3–100 enheter): pris enligt överenskommelse. Avgift på direktbokning: 1 %.</>,
                  <><strong>Byrå</strong> (3–500 enheter eller fler): pris enligt överenskommelse. Avgift på direktbokning: 0,5 %.</>,
                ]}
              />
              <p>
                Priserna anges exklusive moms, som tillkommer. Alla planer har bokningssida. Det finns ingen
                gratisplan och ingen gratis provperiod. För Proff och Byrå gäller priset i den offert du har godkänt.
              </p>
              <p>
                Får du fler enheter än planen omfattar kontaktar vi dig om en plan som passar.
              </p>
            </>
          ),
        },
        {
          h: "Betalning",
          body: (
            <>
              <p>
                Abonnemanget betalas med kort, månadsvis i förskott. Betalningen hanteras av Stripe. Beloppet följer antalet
                enheter i abonnemanget. Lägger du till eller tar bort enheter, eller byter plan, justeras beloppet proportionellt.
              </p>
              <p>
                Går en betalning inte igenom meddelar vi dig via e-post. Är beloppet fortfarande obetalt 14 dagar efter meddelandet får
                vi stänga åtkomsten tills det är betalt. Betalda belopp återbetalas inte, om inte annat följer av tvingande
                lag.
              </p>
            </>
          ),
        },
        {
          h: "Direktbokning och avgift",
          body: (
            <>
              <p>
                När en gäst bokar och betalar på din bokningssida går betalningen via Stripe till ditt eget Stripe-konto. Vi
                drar avgiften för din plan (2 %, 1 % eller 0,5 %) från det gästen betalar. Stripes kortavgift
                tillkommer och går till Stripe. För att ta emot betalningar måste du godkänna Stripes egna villkor.
              </p>
              <p>
                Avtalet om vistelsen ingås mellan dig och gästen. Du är säljare och ansvarar för villkoren, avbokning,
                återbetalning och eventuella tvister om debiteringar. Vi är inte part i avtalet med gästen.
              </p>
            </>
          ),
        },
        {
          h: "Ditt ansvar som uthyrare",
          body: (
            <>
              <p>Du ansvarar för:</p>
              <UL
                items={[
                  "Innehållet du lägger in: texter, bilder, priser, husregler och meddelanden. Du måste ha rätt att använda det, och det måste vara riktigt",
                  "Att följa de regler som gäller där du hyr ut, bland annat krav på registrering eller tillstånd, begränsningar av korttidsuthyrning, brandsäkerhet och konsumentregler",
                  "Skatter och avgifter: skatt på hyresintäkter, moms och besöksavgift eller annan lokal övernattningsavgift där sådan gäller. Beräkningar i tjänsten är hjälpmedel, och du måste själv kontrollera att de stämmer för dig",
                  "Att följa villkoren hos de bokningskanaler du ansluter",
                  "Personuppgifter om dina gäster. Du är personuppgiftsansvarig, se avsnittet om personuppgifter",
                ]}
              />
              <p>Tjänsten får inte användas till något olagligt, till att skicka oönskad marknadsföring eller på ett sätt som skadar tjänsten eller andra kunder.</p>
            </>
          ),
        },
        {
          h: "Kanaler och tredje parter",
          body: (
            <p>
              Tjänsten är beroende av tredje parter, som bokningskanaler, kanalsynk, betalningsleverantör och låsleverantörer. Vi
              styr inte över dem. Synkningen mot kanaler sker med fördröjning, och med kalenderlänkar (iCal) kan fördröjningen vara
              betydande. Dubbelbokningar kan därför förekomma. Du bör hålla koll på aviseringar om konflikter och kontrollera din
              kalender.
            </p>
          ),
        },
        {
          h: "AI-assistenten",
          body: (
            <p>
              Polaris AI tar fram förslag på svar, översättningar, sammanfattningar och priser. På nivån ”Förslag” skickas eller ändras
              ingenting utan att du godkänner det. På nivån ”Halvautomatisk” kan Polaris AI göra enkla saker själv, inom de ramar du
              har satt. AI kan göra fel. Du ansvarar för det som skickas till gäster och för dina priser, även när Polaris AI har
              tagit fram förslaget.
            </p>
          ),
        },
        {
          h: "Tillgänglighet och support",
          body: (
            <p>
              Vi arbetar för att tjänsten ska vara tillgänglig och stabil, men lämnar ingen garanti för drifttid och ingen
              garanterad svarstid på förfrågningar. Tjänsten kan vara otillgänglig vid underhåll, fel eller förhållanden hos
              underleverantörer. Planerat underhåll som märks för kunderna meddelar vi i förväg när vi kan.
            </p>
          ),
        },
        {
          h: "Personuppgifter",
          body: (
            <p>
              För uppgifter om dina gäster är du personuppgiftsansvarig och vi personuppgiftsbiträde.{" "}
              <A href="/databehandleravtale">Personuppgiftsbiträdesavtalet</A> är en del av de här villkoren och gäller från att du börjar
              använda tjänsten. Hur vi behandlar uppgifter om dig som kund framgår av{" "}
              <A href="/personvern">integritetspolicyn</A>.
            </p>
          ),
        },
        {
          h: "Rättigheter",
          body: (
            <p>
              Vi äger tjänsten, programvaran och varumärket. Du får en icke-exklusiv rätt att använda tjänsten så länge
              abonnemanget löper. Du äger dina data och ditt innehåll. Vi får bara rätt att använda det för att leverera tjänsten till
              dig.
            </p>
          ),
        },
        {
          h: "Avtalstid och uppsägning",
          body: (
            <>
              <p>
                Abonnemanget löper månad för månad tills det sägs upp. Du kan säga upp det när som helst i dashboarden. Uppsägningen
                gäller från utgången av den period du har betalat för, och du har åtkomst perioden ut. Har du en särskild överenskommelse om
                bindningstid i en offert gäller den.
              </p>
              <p>
                Vi kan säga upp avtalet med 30 dagars varsel. Vid väsentligt avtalsbrott, som utebliven betalning efter meddelande eller
                olaglig användning, får vi stänga åtkomsten eller häva avtalet omedelbart.
              </p>
              <p>
                Exportera dina data innan kontot avslutas. Efter avslutet raderar vi dem enligt
                personuppgiftsbiträdesavtalet.
              </p>
            </>
          ),
        },
        {
          h: "Ansvar och ansvarsbegränsning",
          body: (
            <>
              <p>
                Vi ansvarar inte för indirekta förluster, som utebliven vinst, förlorade bokningar, dubbelbokningar, förlust av data
                eller krav från gäster och andra tredje parter. Vi ansvarar inte heller för fel eller driftstopp hos
                bokningskanaler, betalningsleverantörer eller andra tredje parter, eller för förhållanden utanför vår kontroll.
              </p>
              <p>
                Vårt sammanlagda ansvar under en tolvmånadersperiod är begränsat till det du har betalat i abonnemangsavgift till oss under de
                tolv månaderna närmast före det att kravet uppstod. Begränsningarna gäller inte vid uppsåt eller grov vårdslöshet från vår sida.
              </p>
              <p>
                Du håller oss skadeslösa för krav från tredje parter som beror på ditt innehåll, din uthyrning eller brott mot de här
                villkoren.
              </p>
            </>
          ),
        },
        {
          h: "Ändringar av villkor och priser",
          body: (
            <p>
              Vi kan ändra villkoren och priserna. Ändringar som är till nackdel för dig meddelas via e-post till kontots ägare minst
              30 dagar innan de träder i kraft. Godkänner du inte ändringen kan du säga upp avtalet innan den börjar gälla. Fortsätter du att använda
              tjänsten därefter gäller de nya villkoren. Priser i en godkänd offert ändras inte under en avtalad bindningstid.
            </p>
          ),
        },
        {
          h: "Tillämplig lag och tvister",
          body: (
            <>
              <p>
                Villkoren regleras av norsk rätt. Tvister ska i första hand lösas i godo. Lyckas inte det avgörs
                tvisten av norsk allmän domstol med Oslo tingrett som första instans.
              </p>
              <p>
                Kontakt: <ContactRef locale="sv" email={company.email || null} />.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
