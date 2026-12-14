import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc, UL } from "@/lib/legal/LegalDoc";
import { privacyContact, supplierIdentity, supplierName } from "@/lib/legal/party";


export default function Doc() {
  const name = supplierName();
  const contact = privacyContact();
  return (
    <LegalDoc
      locale="sv"
      title="Integritetspolicy"
      intro={
        <p>
          Här beskriver vi hur {company.product} behandlar personuppgifter om dig som besöker webbplatsen eller har ett konto, och
          om de gäster som våra kunder registrerar i tjänsten.
        </p>
      }
      sections={[
        {
          h: "Vem som ansvarar",
          body: (
            <>
              <p>
                <strong>Kundkonton och webbplatsen:</strong> {company.legalName ? supplierIdentity("sv") : `Bolaget bakom ${company.product}`}{" "}
                är personuppgiftsansvarig för uppgifter om kunder, användare och besökare.
              </p>
              <p>
                <strong>Gästdata:</strong> Uthyraren (vår kund) är personuppgiftsansvarig för uppgifter om sina gäster. Vi
                är personuppgiftsbiträde och behandlar dem bara för kundens räkning, enligt <A href="/databehandleravtale">personuppgiftsbiträdesavtalet</A>.
                Är du gäst och har frågor om dina uppgifter ska du därför först kontakta den uthyrare du har bokat hos.
              </p>
              <p>
                Kontakta oss om personuppgifter: <ContactRef locale="sv" email={contact} />.
              </p>
            </>
          ),
        },
        {
          h: "Uppgifter om kunder och användare",
          body: (
            <>
              <UL
                items={[
                  "Konto: namn, e-post, lösenord (lagras bara som hash), roll och vilken organisation du tillhör",
                  "Verksamhet: företagsnamn, organisationsnummer, adress och de utbetalningsuppgifter du lägger in",
                  "Abonnemang: plan, antal enheter, fakturor och betalningsstatus. Kortuppgifter finns hos Stripe, inte hos oss",
                  "Användning av AI-assistenten: antal förfrågningar och förbrukning per organisation, för kostnadskontroll",
                  "Förfrågningar: det du skriver i kontakt-, demo- och offertformulär",
                  "Tekniska loggar: IP-adress, tidpunkt och felmeddelanden hos våra driftleverantörer",
                ]}
              />
              <p>
                Den rättsliga grunden är avtalet med dig (GDPR artikel 6.1 b), bokföringsskyldigheten för fakturor (artikel 6.1 c) och vårt
                berättigade intresse av att svara på förfrågningar, hålla tjänsten säker och rätta fel (artikel 6.1 f).
              </p>
            </>
          ),
        },
        {
          h: "Uppgifter om gäster",
          body: (
            <>
              <p>För uthyrarens räkning lagrar vi det som kommer från bokningskanalerna, från direktbokning eller som uthyraren själv lägger in:</p>
              <UL
                items={[
                  "Namn, e-post, telefon, land och språk",
                  "Bokningar: datum, antal gäster, belopp och betalningsstatus",
                  "Meddelanden mellan gäst och uthyrare",
                  "Uthyrarens egna anteckningar och etiketter på gästen",
                  "Dörrkoder och tidsperioder när uthyraren använder smartlås",
                  "Omdömen",
                ]}
              />
              <p>Uthyraren bestämmer ändamålet och ansvarar för den rättsliga grunden, som regel avtalet om vistelsen.</p>
            </>
          ),
        },
        {
          h: "AI-assistenten",
          body: (
            <p>
              När uthyraren använder AI-assistenten Polaris AI skickas det aktuella meddelandet och nödvändiga bokningsuppgifter till
              vår AI-leverantör, Anthropic, för att ta fram ett förslag på svar, en översättning eller en sammanfattning. Behandlingen
              kan ske utanför EU/EES och grundar sig då på EU:s standardavtalsklausuler. Enligt leverantörens villkor används
              innehållet inte för att träna AI-modeller. Polaris AI fattar inga beslut med rättslig verkan för gästen.
            </p>
          ),
        },
        {
          h: "Vilka vi delar uppgifter med",
          body: (
            <>
              <p>
                Vi använder underleverantörer för drift, databas, betalning, e-post, kanalsynk och AI. Alla finns i{" "}
                <A href="/underleverandorer">förteckningen över underleverantörer</A>, med ändamål, vilka uppgifter de får och var
                behandlingen sker. Några används bara när en funktion är aktiverad.
              </p>
              <p>
                Databasen finns i EU. Vissa leverantörer kan behandla uppgifter utanför EU/EES. Då använder vi en giltig
                överföringsgrund, som EU:s standardavtalsklausuler. Vi säljer inte personuppgifter och delar dem
                inte för marknadsföring.
              </p>
            </>
          ),
        },
        {
          h: "Hur länge vi lagrar uppgifterna",
          body: (
            <UL
              items={[
                "Kundkonto: så länge du är kund. När kontot har avslutats raderar vi uppgifterna senast 90 dagar senare, med undantagen nedan",
                "Gästdata: så länge uthyraren har ett konto, eller tills uthyraren raderar eller anonymiserar gästen. I dag finns ingen automatisk radering efter en viss tid",
                "Räkenskapsmaterial (fakturor, bokningar med belopp): fem år efter räkenskapsårets slut, som den norska bokföringslagen (bokføringsloven) kräver. Anonymiserade gäster finns därför kvar som bokningar och belopp utan namn och kontaktuppgifter",
                "Förfrågningar från formulär: tills ärendet är avslutat, och upp till 12 månader därefter",
                "Säkerhetskopior: skrivs över enligt databasleverantörens ordinarie rutin",
              ]}
            />
          ),
        },
        {
          h: "Radering och export av gästdata",
          body: (
            <p>
              Uthyraren kan själv hämta ut allt som är lagrat om en gäst (som en fil) och radera eller anonymisera gästen, från
              gästens sida i dashboarden. Bara ägare och administratör kan göra det, och varje export och radering loggas. Vid
              anonymisering tas namn, e-post, telefon, anteckningar och meddelandeinnehåll bort. Bokningar och belopp sparas utan
              personuppgifter av hänsyn till bokföringen.
            </p>
          ),
        },
        {
          h: "Säkerhet",
          body: (
            <p>
              Överföringen är krypterad, databasen är krypterad hos leverantören, varje kund ser bara sina egna data och databasen
              säkerhetskopieras dagligen hos databasleverantören. Mer om åtgärderna finns i{" "}
              <A href="/databehandleravtale">personuppgiftsbiträdesavtalet</A>.
            </p>
          ),
        },
        {
          h: "Kakor",
          body: (
            <p>
              Vi sätter bara nödvändiga kakor: för inloggning, vald organisation och språkval. Vi använder inga
              analys- eller spårningsverktyg och inga kakor för marknadsföring. Se{" "}
              <A href="/informasjonskapsler">översikten över kakor</A>.
            </p>
          ),
        },
        {
          h: "Dina rättigheter",
          body: (
            <>
              <p>
                Du har rätt till tillgång, rättelse, radering, begränsning och dataportabilitet, och rätt att invända mot behandling som
                grundar sig på berättigat intresse. Skriv till <ContactRef locale="sv" email={contact} />. Vi svarar inom en månad.
              </p>
              <p>
                Är du gäst hos någon av våra kunder skickar du din begäran till uthyraren. Kommer den till oss skickar vi den vidare till
                uthyraren.
              </p>
            </>
          ),
        },
        {
          h: "Klagomål",
          body: (
            <p>
              Anser du att vi behandlar uppgifter i strid med regelverket vill vi gärna att du hör av dig till oss först. Du kan också lämna klagomål
              till norska Datatilsynet (den norska dataskyddsmyndigheten), se{" "}
              <a href="https://www.datatilsynet.no" className="font-medium text-fjord-700 underline" rel="noreferrer">
                datatilsynet.no
              </a>
              .
            </p>
          ),
        },
        {
          h: "Ändringar",
          body: (
            <p>
              {name} kan uppdatera policyn när tjänsten eller regelverket ändras. Datumet högst upp visar den senaste ändringen.
              Väsentliga ändringar meddelas kunder via e-post.
            </p>
          ),
        },
      ]}
    />
  );
}
