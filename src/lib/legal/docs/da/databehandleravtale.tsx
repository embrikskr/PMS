import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc, UL } from "@/lib/legal/LegalDoc";
import { privacyContact, supplierIdentity, supplierName } from "@/lib/legal/party";
import { listSubprocessors, SUBPROCESSOR_NOTICE_DAYS } from "@/lib/legal/subprocessors";


/** Liten forbokstav midt i en setning, men ikke for forkortelser som AI og SMS. */
const lowerFirst = (t: string) => (/^\p{Lu}\p{Lu}/u.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

export default function Doc() {
  const name = supplierName();
  const contact = privacyContact();
  const subs = listSubprocessors("da").filter((s) => s.personalData);
  return (
    <LegalDoc
      locale="da"
      title="Databehandleraftale"
      print
      intro={
        <>
          <p>
            Denne aftale regulerer, hvordan {name} behandler personoplysninger på vegne af kunden efter databeskyttelsesforordningens
            (GDPR) artikel 28. Kunden er dataansvarlig for oplysninger om sine gæster. Vi er databehandler.
          </p>
          <p className="mt-4 text-base">
            Aftalen er en del af <A href="/vilkar">vilkårene</A> og gælder, fra kunden tager tjenesten i brug. Den skal ikke
            underskrives for at gælde.
          </p>
        </>
      }
      sections={[
        {
          h: "Parter",
          body: (
            <>
              <p>
                <strong>Dataansvarlig:</strong> kunden, det vil sige den virksomhed eller person, der har oprettet en konto i{" "}
                {company.product} (»kunden«).
              </p>
              <p>
                <strong>Databehandler:</strong> {supplierIdentity("da")} (»leverandøren«, »vi«).
              </p>
              <p>
                For oplysninger om kundens egne brugere og fakturering er leverandøren selv dataansvarlig. Det er
                beskrevet i <A href="/personvern">privatlivspolitikken</A> og er ikke omfattet af denne aftale.
              </p>
            </>
          ),
        },
        {
          h: "Formål og varighed",
          body: (
            <>
              <p>
                Vi behandler kun personoplysninger for at levere tjenesten til kunden: administration af bookinger og kalender,
                kanalsynkronisering, beskeder til og fra gæster, betaling for direkte bookinger, drift af opgaver som rengøring og adgang,
                AI-forslag, når kunden bruger dem, samt fejlretning, sikkerhed og sikkerhedskopiering.
              </p>
              <p>Behandlingen varer, så længe kunden har en konto, og indtil oplysningerne er slettet efter punkt 13.</p>
            </>
          ),
        },
        {
          h: "Registrerede og oplysninger",
          body: (
            <>
              <p>
                <strong>Kategorier af registrerede:</strong> kundens gæster og medrejsende, som kunden registrerer, og personer,
                som kunden lægger ind som ejere, rengøringshjælp eller andre samarbejdspartnere.
              </p>
              <p>
                <strong>Typer af oplysninger:</strong>
              </p>
              <UL
                items={[
                  "Navn, e-mail, telefon, land og sprog",
                  "Bookinger: datoer, antal gæster, beløb, betalingsstatus og bookingkanal",
                  "Beskeder mellem kunden og gæsten samt noter, kunden skriver om gæsten",
                  "Dørkoder og tidsrum, når smartlås er i brug",
                  "Anmeldelser fra gæster",
                ]}
              />
              <p>
                Tjenesten er ikke lavet til særlige kategorier af personoplysninger (som helbredsoplysninger). Kunden må ikke
                lægge sådanne oplysninger ind ud over det, en gæst selv skriver i en besked. Kortnumre behandles af
                betalingsudbyderen og gemmes ikke hos os.
              </p>
            </>
          ),
        },
        {
          h: "Instruks",
          body: (
            <>
              <p>
                Vi behandler kun oplysningerne efter dokumenteret instruks fra kunden. Vilkårene, denne aftale og kundens brug
                af og indstillinger i tjenesten udgør instruksen. Vi bruger ikke gæstedata til egne formål, og vi sælger dem
                ikke.
              </p>
              <p>
                Mener vi, at en instruks er i strid med databeskyttelsesreglerne, giver vi kunden besked. Skal vi efter lovgivningen behandle
                oplysninger på en anden måde, underretter vi kunden først, så vidt loven tillader det.
              </p>
            </>
          ),
        },
        {
          h: "Kundens ansvar",
          body: (
            <p>
              Kunden har ansvaret for, at der er et behandlingsgrundlag for behandlingen, for at informere sine gæster og for, at
              de oplysninger, kunden lægger ind, er rigtige og nødvendige. Kunden styrer selv, hvem i egen virksomhed der har
              adgang til tjenesten.
            </p>
          ),
        },
        {
          h: "Tavshedspligt",
          body: (
            <p>
              Kun personer, der har brug for det for at levere tjenesten, har adgang til oplysningerne. De har tavshedspligt efter
              aftale eller lov. Tavshedspligten gælder også, efter at aftalen er ophørt.
            </p>
          ),
        },
        {
          h: "Sikkerhed",
          body: (
            <>
              <p>Vi har foranstaltninger, der passer til risikoen, efter GDPR artikel 32. I dag er det blandt andet:</p>
              <UL
                items={[
                  "Krypteret overførsel (TLS) mellem browser, tjenesten og underleverandører",
                  "Krypteret lagring af databasen hos databaseleverandøren",
                  "Adskillelse mellem kunder i databasen (sikkerhed på rækkeniveau), så en kunde kun ser sine egne data",
                  "Rollestyret adgang for kundens brugere. Eksport og sletning af gæstedata er forbeholdt ejer og administrator",
                  "Adgangskoder gemmes kun som saltet hash hos loginleverandøren",
                  "Daglige sikkerhedskopier af databasen hos databaseleverandøren",
                  "Log over eksport og sletning af gæstedata",
                ]}
              />
              <p>
                Vi giver ingen garanti for oppetid eller gendannelsestid. Foranstaltningerne kan ændres over tid, men sikkerhedsniveauet
                må ikke blive lavere.
              </p>
            </>
          ),
        },
        {
          h: "Underleverandører",
          body: (
            <>
              <p>
                Kunden giver os en generel godkendelse til at bruge underleverandører (underdatabehandlere). Vi indgår databehandleraftale med hver af
                dem med mindst lige så strenge forpligtelser som her, og vi er ansvarlige over for kunden for det, de gør.
              </p>
              <p>Underleverandører ved aftalens indgåelse:</p>
              <UL
                items={subs.map((s) => (
                  <>
                    <strong>{s.name}</strong> ({s.entity}): {lowerFirst(s.purpose)}.{" "}
                    {s.condition ? `${s.condition}.` : ""}
                  </>
                ))}
              />
              <p>
                Den opdaterede liste står på <A href="/underleverandorer">siden om underleverandører</A>. Vi giver kunden besked på
                e-mail mindst {SUBPROCESSOR_NOTICE_DAYS} dage, før en ny underleverandør tages i brug, eller en udskiftes. Kunden
                kan gøre indsigelse inden for fristen. Finder vi ingen løsning, kan kunden opsige tjenesten med virkning fra det tidspunkt, hvor ændringen
                træder i kraft.
              </p>
            </>
          ),
        },
        {
          h: "Overførsel til lande uden for EU/EØS",
          body: (
            <p>
              Databasen ligger i EU. Nogle underleverandører kan behandle oplysninger uden for EU/EØS, særligt i USA. Det gælder
              blandt andet AI-leverandøren og e-mailleverandøren. En sådan overførsel sker kun med et gyldigt overførselsgrundlag efter
              GDPR kapitel V, som EU-Kommissionens standardkontraktbestemmelser (SCC) eller en afgørelse om tilstrækkeligheden af
              beskyttelsesniveauet. Hvilke leverandører det gælder, står i listen over underleverandører.
            </p>
          ),
        },
        {
          h: "Bistand til kunden",
          body: (
            <>
              <p>
                Kunden kan selv hente og slette oplysninger om en gæst i dashboardet: på gæstens side findes »Eksportér
                data« og »Slet/anonymisér gæst«. Bookinger og beløb bevares i anonymiseret form, fordi den norske bogføringslov kræver
                opbevaring af regnskabsmateriale i fem år.
              </p>
              <p>
                Får vi en henvendelse direkte fra en gæst om indsigt, berigtigelse eller sletning, sender vi den videre til kunden
                uden unødig forsinkelse og svarer ikke selv på kundens vegne. Vi bistår også, så vidt det er rimeligt, med
                konsekvensanalyser vedrørende databeskyttelse og forudgående høring af tilsynsmyndigheden, når kunden har brug for det.
              </p>
            </>
          ),
        },
        {
          h: "Brud på persondatasikkerheden",
          body: (
            <p>
              Opdager vi et brud på persondatasikkerheden, der vedrører kundens data, underretter vi kunden uden unødig
              forsinkelse, efter at vi er blevet opmærksomme på det. Underretningen sendes til e-mailadressen på kontoens ejer og fortæller, hvad der
              er sket, hvilke oplysninger og omtrent hvor mange registrerede det vedrører, de sandsynlige konsekvenser, og hvad vi har
              gjort og foreslår at gøre. Det er kunden, der anmelder bruddet til tilsynsmyndigheden og underretter de registrerede, når det kræves.
            </p>
          ),
        },
        {
          h: "Dokumentation og revision",
          body: (
            <p>
              Vi giver kunden de oplysninger, der er nødvendige for at påvise, at forpligtelserne i GDPR artikel 28 er opfyldt. Kunden kan én
              gang om året, eller oftere ved et konkret sikkerhedsbrud, bede om en revision. Den aftales med mindst 30 dages varsel,
              gennemføres i normal arbejdstid og sådan, at andre kunders data ikke bliver tilgængelige. Hver part dækker sine egne
              omkostninger. Revision hos underleverandører sker gennem deres egne rapporter og certificeringer.
            </p>
          ),
        },
        {
          h: "Sletning og tilbagelevering",
          body: (
            <>
              <p>
                Kunden kan når som helst eksportere sine data fra dashboardet. Når aftalen ophører, kan kunden bede om, at
                dataene slettes eller udleveres. Vi sletter kundens gæstedata senest 90 dage efter, at kontoen er lukket,
                medmindre lovgivningen pålægger os at opbevare dem længere.
              </p>
              <p>
                Sikkerhedskopier overskrives efter databaseleverandørens sædvanlige rutine og bruges i mellemtiden ikke til andet end
                gendannelse.
              </p>
            </>
          ),
        },
        {
          h: "Ansvar, varighed og lovvalg",
          body: (
            <>
              <p>
                Ansvarsbegrænsningen i vilkårene gælder også for denne aftale, så vidt loven tillader det. Den begrænser
                ikke de registreredes rettigheder efter GDPR artikel 82.
              </p>
              <p>
                Aftalen gælder, så længe vi behandler personoplysninger for kunden. Ved uoverensstemmelse om behandling af
                personoplysninger går denne aftale forud for vilkårene. Aftalen er underlagt norsk ret med samme værneting som
                vilkårene.
              </p>
              <p>
                Spørgsmål om aftalen: <ContactRef locale="da" email={contact} />.
              </p>
            </>
          ),
        },
      ]}
      after={
        <div className="mt-14 hidden print:block">
          <p className="text-sm text-ink/80">
            Aftalen gælder uden underskrift. Felterne nedenfor kan bruges af kunder, der ønsker et underskrevet eksemplar.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-10 text-sm">
            <div>
              <p className="font-semibold">Dataansvarlig (kunden)</p>
              <p className="mt-12 border-t border-ink/40 pt-1">Sted, dato og underskrift</p>
              <p className="mt-10 border-t border-ink/40 pt-1">Navn, virksomhed og CVR-/org.nr.</p>
            </div>
            <div>
              <p className="font-semibold">Databehandler{company.legalName ? ` (${company.legalName})` : ""}</p>
              <p className="mt-12 border-t border-ink/40 pt-1">Sted, dato og underskrift</p>
              <p className="mt-10 border-t border-ink/40 pt-1">Navn og rolle</p>
            </div>
          </div>
        </div>
      }
    />
  );
}
