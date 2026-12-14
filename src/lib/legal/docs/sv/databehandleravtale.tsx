import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc, UL } from "@/lib/legal/LegalDoc";
import { privacyContact, supplierIdentity, supplierName } from "@/lib/legal/party";
import { listSubprocessors, SUBPROCESSOR_NOTICE_DAYS } from "@/lib/legal/subprocessors";


/** Liten forbokstav midt i en setning, men ikke for forkortelser som AI og SMS. */
const lowerFirst = (t: string) => (/^\p{Lu}\p{Lu}/u.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

export default function Doc() {
  const name = supplierName();
  const contact = privacyContact();
  const subs = listSubprocessors("sv").filter((s) => s.personalData);
  return (
    <LegalDoc
      locale="sv"
      title="Personuppgiftsbiträdesavtal"
      print
      intro={
        <>
          <p>
            Det här avtalet reglerar hur {name} behandlar personuppgifter för kundens räkning, enligt dataskyddsförordningen
            (GDPR) artikel 28. Kunden är personuppgiftsansvarig för uppgifter om sina gäster. Vi är personuppgiftsbiträde.
          </p>
          <p className="mt-4 text-base">
            Avtalet är en del av <A href="/vilkar">villkoren</A> och gäller från att kunden börjar använda tjänsten. Det behöver inte
            undertecknas för att gälla.
          </p>
        </>
      }
      sections={[
        {
          h: "Parter",
          body: (
            <>
              <p>
                <strong>Personuppgiftsansvarig:</strong> kunden, det vill säga den verksamhet eller person som har skapat ett konto i{" "}
                {company.product} (”kunden”).
              </p>
              <p>
                <strong>Personuppgiftsbiträde:</strong> {supplierIdentity("sv")} (”leverantören”, ”vi”).
              </p>
              <p>
                För uppgifter om kundens egna användare och fakturering är leverantören själv personuppgiftsansvarig. Det
                beskrivs i <A href="/personvern">integritetspolicyn</A> och omfattas inte av det här avtalet.
              </p>
            </>
          ),
        },
        {
          h: "Ändamål och varaktighet",
          body: (
            <>
              <p>
                Vi behandlar personuppgifter bara för att leverera tjänsten till kunden: administration av bokningar och kalender,
                kanalsynk, meddelanden till och från gäster, betalning för direktbokningar, drift av uppgifter som städning och åtkomst,
                AI-förslag när kunden använder dem samt felrättning, säkerhet och säkerhetskopiering.
              </p>
              <p>Behandlingen pågår så länge kunden har ett konto, och tills uppgifterna har raderats enligt punkt 13.</p>
            </>
          ),
        },
        {
          h: "Registrerade och uppgifter",
          body: (
            <>
              <p>
                <strong>Kategorier av registrerade:</strong> kundens gäster och medresenärer som kunden registrerar, och personer som
                kunden lägger in som ägare, städare eller andra samarbetspartner.
              </p>
              <p>
                <strong>Typer av uppgifter:</strong>
              </p>
              <UL
                items={[
                  "Namn, e-post, telefon, land och språk",
                  "Bokningar: datum, antal gäster, belopp, betalningsstatus och bokningskanal",
                  "Meddelanden mellan kunden och gästen, och anteckningar som kunden skriver om gästen",
                  "Dörrkoder och tidsperioder när smartlås används",
                  "Omdömen från gäster",
                ]}
              />
              <p>
                Tjänsten är inte gjord för särskilda kategorier av personuppgifter (som hälsouppgifter). Kunden ska inte
                lägga in sådana uppgifter utöver det en gäst själv skriver i ett meddelande. Kortnummer behandlas av
                betalningsleverantören och lagras inte hos oss.
              </p>
            </>
          ),
        },
        {
          h: "Instruktioner",
          body: (
            <>
              <p>
                Vi behandlar uppgifterna bara enligt dokumenterade instruktioner från kunden. Villkoren, det här avtalet och kundens användning
                av och inställningar i tjänsten utgör instruktionerna. Vi använder inte gästdata för egna ändamål, och vi säljer dem
                inte.
              </p>
              <p>
                Anser vi att en instruktion strider mot dataskyddsreglerna meddelar vi kunden. Måste vi enligt lag behandla
                uppgifter på annat sätt underrättar vi kunden först, så långt lagen tillåter det.
              </p>
            </>
          ),
        },
        {
          h: "Kundens ansvar",
          body: (
            <p>
              Kunden ansvarar för att det finns en rättslig grund för behandlingen, för att informera sina gäster och för att
              de uppgifter kunden lägger in är riktiga och nödvändiga. Kunden styr själv vilka i den egna verksamheten som har
              åtkomst till tjänsten.
            </p>
          ),
        },
        {
          h: "Tystnadsplikt",
          body: (
            <p>
              Bara personer som behöver det för att leverera tjänsten har åtkomst till uppgifterna. De har tystnadsplikt genom
              avtal eller lag. Tystnadsplikten gäller även efter att avtalet har upphört.
            </p>
          ),
        },
        {
          h: "Säkerhet",
          body: (
            <>
              <p>Vi har åtgärder som är anpassade till risken, enligt GDPR artikel 32. I dag är det bland annat:</p>
              <UL
                items={[
                  "Krypterad överföring (TLS) mellan webbläsare, tjänsten och underleverantörer",
                  "Krypterad lagring av databasen hos databasleverantören",
                  "Åtskillnad mellan kunder i databasen (säkerhet på radnivå), så att en kund bara ser sina egna data",
                  "Rollstyrd åtkomst för kundens användare. Export och radering av gästdata är förbehållen ägare och administratör",
                  "Lösenord lagras bara som saltad hash hos inloggningsleverantören",
                  "Dagliga säkerhetskopior av databasen hos databasleverantören",
                  "Logg över export och radering av gästdata",
                ]}
              />
              <p>
                Vi lämnar ingen garanti för drifttid eller återställningstid. Åtgärderna kan ändras över tid, men säkerhetsnivån
                ska inte bli lägre.
              </p>
            </>
          ),
        },
        {
          h: "Underbiträden",
          body: (
            <>
              <p>
                Kunden ger oss ett allmänt tillstånd att anlita underbiträden. Vi ingår personuppgiftsbiträdesavtal med vart och ett av
                dem med minst lika stränga skyldigheter som här, och vi ansvarar gentemot kunden för det de gör.
              </p>
              <p>Underbiträden när avtalet ingås:</p>
              <UL
                items={subs.map((s) => (
                  <>
                    <strong>{s.name}</strong> ({s.entity}): {lowerFirst(s.purpose)}.{" "}
                    {s.condition ? `${s.condition}.` : ""}
                  </>
                ))}
              />
              <p>
                Den aktuella förteckningen finns på <A href="/underleverandorer">sidan om underleverantörer</A>. Vi meddelar kunden via
                e-post minst {SUBPROCESSOR_NOTICE_DAYS} dagar innan ett nytt underbiträde börjar anlitas eller ett byts ut. Kunden
                kan invända inom fristen. Hittar vi ingen lösning kan kunden säga upp tjänsten med verkan från att ändringen
                träder i kraft.
              </p>
            </>
          ),
        },
        {
          h: "Överföring till länder utanför EU/EES",
          body: (
            <p>
              Databasen finns i EU. Vissa underbiträden kan behandla uppgifter utanför EU/EES, särskilt i USA. Det gäller
              bland annat AI-leverantören och e-postleverantören. Sådan överföring sker bara med en giltig överföringsgrund enligt
              GDPR kapitel V, som EU:s standardavtalsklausuler (SCC) eller ett beslut om adekvat
              skyddsnivå. Vilka leverantörer det gäller framgår av förteckningen över underleverantörer.
            </p>
          ),
        },
        {
          h: "Bistånd till kunden",
          body: (
            <>
              <p>
                Kunden kan själv hämta ut och radera uppgifter om en gäst i dashboarden: på gästens sida finns ”Exportera
                uppgifter” och ”Radera/anonymisera gäst”. Bokningar och belopp sparas i anonymiserad form eftersom den norska bokföringslagen (bokføringsloven) kräver
                att räkenskapsmaterial bevaras i fem år.
              </p>
              <p>
                Får vi en begäran direkt från en gäst om tillgång, rättelse eller radering skickar vi den vidare till kunden
                utan onödigt dröjsmål och svarar inte själva för kundens räkning. Vi bistår också, så långt det är rimligt, med
                konsekvensbedömning avseende dataskydd och förhandssamråd med norska Datatilsynet (den norska dataskyddsmyndigheten) när kunden behöver det.
              </p>
            </>
          ),
        },
        {
          h: "Personuppgiftsincidenter",
          body: (
            <p>
              Upptäcker vi en personuppgiftsincident som gäller kundens data underrättar vi kunden utan onödigt
              dröjsmål efter att vi fick kännedom om den. Underrättelsen skickas till e-postadressen för kontots ägare och beskriver vad som
              har hänt, vilka uppgifter och ungefär hur många registrerade det gäller, sannolika konsekvenser och vad vi har
              gjort och föreslår att göra. Det är kunden som anmäler till Datatilsynet och informerar de registrerade när det krävs.
            </p>
          ),
        },
        {
          h: "Dokumentation och revision",
          body: (
            <p>
              Vi ger kunden den information som behövs för att visa att skyldigheterna i GDPR artikel 28 är uppfyllda. Kunden kan en
              gång per år, eller oftare vid en konkret incident, begära en revision. Den avtalas med minst 30 dagars varsel,
              genomförs under ordinarie arbetstid och så att andra kunders data inte blir tillgängliga. Vardera parten står för sina egna
              kostnader. Revision hos underbiträden sker genom deras egna rapporter och certifieringar.
            </p>
          ),
        },
        {
          h: "Radering och återlämnande",
          body: (
            <>
              <p>
                Kunden kan när som helst exportera sina data från dashboarden. När avtalet upphör kan kunden begära att
                uppgifterna raderas eller lämnas ut. Vi raderar kundens gästdata senast 90 dagar efter att kontot har avslutats,
                om inte lag ålägger oss att bevara dem längre.
              </p>
              <p>
                Säkerhetskopior skrivs över enligt databasleverantörens ordinarie rutin och används under tiden inte till annat än
                återställning.
              </p>
            </>
          ),
        },
        {
          h: "Ansvar, avtalstid och tillämplig lag",
          body: (
            <>
              <p>
                Ansvarsbegränsningen i villkoren gäller också för det här avtalet, så långt lagen tillåter det. Den begränsar
                inte de registrerades rättigheter enligt GDPR artikel 82.
              </p>
              <p>
                Avtalet gäller så länge vi behandlar personuppgifter för kunden. Om avtalen strider mot varandra i fråga om behandling av
                personuppgifter har det här avtalet företräde framför villkoren. Avtalet regleras av norsk rätt, med samma behöriga domstol som
                villkoren.
              </p>
              <p>
                Frågor om avtalet: <ContactRef locale="sv" email={contact} />.
              </p>
            </>
          ),
        },
      ]}
      after={
        <div className="mt-14 hidden print:block">
          <p className="text-sm text-ink/80">
            Avtalet gäller utan underskrift. Fälten nedan kan användas av kunder som vill ha ett undertecknat exemplar.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-10 text-sm">
            <div>
              <p className="font-semibold">Personuppgiftsansvarig (kunden)</p>
              <p className="mt-12 border-t border-ink/40 pt-1">Ort, datum och underskrift</p>
              <p className="mt-10 border-t border-ink/40 pt-1">Namn, verksamhet och org.nr</p>
            </div>
            <div>
              <p className="font-semibold">Personuppgiftsbiträde{company.legalName ? ` (${company.legalName})` : ""}</p>
              <p className="mt-12 border-t border-ink/40 pt-1">Ort, datum och underskrift</p>
              <p className="mt-10 border-t border-ink/40 pt-1">Namn och roll</p>
            </div>
          </div>
        </div>
      }
    />
  );
}
