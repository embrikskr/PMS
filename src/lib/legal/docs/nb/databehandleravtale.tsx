import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc, UL } from "@/lib/legal/LegalDoc";
import { privacyContact, supplierIdentity, supplierName } from "@/lib/legal/party";
import { listSubprocessors, SUBPROCESSOR_NOTICE_DAYS } from "@/lib/legal/subprocessors";


/** Liten forbokstav midt i en setning, men ikke for forkortelser som AI og SMS. */
const lowerFirst = (t: string) => (/^\p{Lu}\p{Lu}/u.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

export default function Doc() {
  const name = supplierName();
  const contact = privacyContact();
  const subs = listSubprocessors("nb").filter((s) => s.personalData);
  return (
    <LegalDoc
      locale="nb"
      title="Databehandleravtale"
      print
      intro={
        <>
          <p>
            Denne avtalen regulerer hvordan {name} behandler personopplysninger på vegne av kunden, etter personvernforordningen
            (GDPR) artikkel 28. Kunden er behandlingsansvarlig for opplysninger om sine gjester. Vi er databehandler.
          </p>
          <p className="mt-4 text-base">
            Avtalen er en del av <A href="/vilkar">vilkårene</A> og gjelder fra kunden tar tjenesten i bruk. Den trenger ikke
            signeres for å gjelde.
          </p>
        </>
      }
      sections={[
        {
          h: "Parter",
          body: (
            <>
              <p>
                <strong>Behandlingsansvarlig:</strong> kunden, det vil si virksomheten eller personen som har opprettet konto i{" "}
                {company.product} («kunden»).
              </p>
              <p>
                <strong>Databehandler:</strong> {supplierIdentity("nb")} («leverandøren», «vi»).
              </p>
              <p>
                For opplysninger om kundens egne brukere og fakturering er leverandøren selv behandlingsansvarlig. Det er
                beskrevet i <A href="/personvern">personvernerklæringen</A> og omfattes ikke av denne avtalen.
              </p>
            </>
          ),
        },
        {
          h: "Formål og varighet",
          body: (
            <>
              <p>
                Vi behandler personopplysninger bare for å levere tjenesten til kunden: administrasjon av bookinger og kalender,
                kanalsynk, meldinger til og fra gjester, betaling for direktebookinger, drift av oppgaver som renhold og tilgang,
                AI-forslag når kunden bruker dem, og feilretting, sikkerhet og sikkerhetskopiering.
              </p>
              <p>Behandlingen varer så lenge kunden har konto, og til opplysningene er slettet etter punkt 13.</p>
            </>
          ),
        },
        {
          h: "Registrerte og opplysninger",
          body: (
            <>
              <p>
                <strong>Kategorier av registrerte:</strong> kundens gjester og medreisende som kunden registrerer, og personer
                kunden legger inn som eiere, renholdere eller andre samarbeidspartnere.
              </p>
              <p>
                <strong>Typer opplysninger:</strong>
              </p>
              <UL
                items={[
                  "Navn, e-post, telefon, land og språk",
                  "Bookinger: datoer, antall gjester, beløp, betalingsstatus og bookingkanal",
                  "Meldinger mellom kunden og gjesten, og notater kunden skriver om gjesten",
                  "Dørkoder og tidsrom når smartlås er i bruk",
                  "Anmeldelser fra gjester",
                ]}
              />
              <p>
                Tjenesten er ikke laget for særlige kategorier av personopplysninger (som helseopplysninger). Kunden skal ikke
                legge inn slike opplysninger utover det en gjest selv skriver i en melding. Kortnummer behandles av
                betalingsleverandøren og lagres ikke hos oss.
              </p>
            </>
          ),
        },
        {
          h: "Instruks",
          body: (
            <>
              <p>
                Vi behandler opplysningene bare etter dokumentert instruks fra kunden. Vilkårene, denne avtalen og kundens bruk
                av og innstillinger i tjenesten utgjør instruksen. Vi bruker ikke gjestedata til egne formål, og vi selger dem
                ikke.
              </p>
              <p>
                Mener vi at en instruks er i strid med personvernregelverket, sier vi fra til kunden. Må vi etter lov behandle
                opplysninger på annen måte, varsler vi kunden først, så langt loven tillater det.
              </p>
            </>
          ),
        },
        {
          h: "Kundens ansvar",
          body: (
            <p>
              Kunden har ansvar for at det finnes rettslig grunnlag for behandlingen, for å informere gjestene sine, og for at
              opplysningene kunden legger inn er riktige og nødvendige. Kunden styrer selv hvem i egen virksomhet som har
              tilgang til tjenesten.
            </p>
          ),
        },
        {
          h: "Taushetsplikt",
          body: (
            <p>
              Bare personer som trenger det for å levere tjenesten, har tilgang til opplysningene. De har taushetsplikt gjennom
              avtale eller lov. Taushetsplikten gjelder også etter at avtalen er avsluttet.
            </p>
          ),
        },
        {
          h: "Sikkerhet",
          body: (
            <>
              <p>Vi har tiltak som passer til risikoen, etter GDPR artikkel 32. I dag er det blant annet:</p>
              <UL
                items={[
                  "Kryptert overføring (TLS) mellom nettleser, tjenesten og underleverandører",
                  "Kryptert lagring av databasen hos databaseleverandøren",
                  "Skille mellom kunder i databasen (radnivåsikkerhet), slik at en kunde bare ser egne data",
                  "Rollestyrt tilgang for kundens brukere. Eksport og sletting av gjestedata er forbeholdt eier og administrator",
                  "Passord lagres bare som saltet hash hos innloggingsleverandøren",
                  "Daglige sikkerhetskopier av databasen hos databaseleverandøren",
                  "Logg over eksport og sletting av gjestedata",
                ]}
              />
              <p>
                Vi gir ingen garanti for oppetid eller gjenopprettingstid. Tiltakene kan endres over tid, men sikkerhetsnivået
                skal ikke bli lavere.
              </p>
            </>
          ),
        },
        {
          h: "Underleverandører",
          body: (
            <>
              <p>
                Kunden gir oss en generell tillatelse til å bruke underleverandører. Vi inngår databehandleravtale med hver av
                dem med minst like strenge plikter som her, og vi er ansvarlige overfor kunden for det de gjør.
              </p>
              <p>Underleverandører når avtalen inngås:</p>
              <UL
                items={subs.map((s) => (
                  <>
                    <strong>{s.name}</strong> ({s.entity}): {lowerFirst(s.purpose)}.{" "}
                    {s.condition ? `${s.condition}.` : ""}
                  </>
                ))}
              />
              <p>
                Den oppdaterte listen står på <A href="/underleverandorer">siden om underleverandører</A>. Vi varsler kunden på
                e-post minst {SUBPROCESSOR_NOTICE_DAYS} dager før en ny underleverandør tas i bruk eller en byttes ut. Kunden
                kan protestere innen fristen. Finner vi ingen løsning, kan kunden si opp tjenesten med virkning fra endringen
                trer i kraft.
              </p>
            </>
          ),
        },
        {
          h: "Overføring til land utenfor EU/EØS",
          body: (
            <p>
              Databasen ligger i EU. Noen underleverandører kan behandle opplysninger utenfor EU/EØS, særlig i USA. Det gjelder
              blant annet AI-leverandøren og e-postleverandøren. Slik overføring skjer bare med gyldig overføringsgrunnlag etter
              GDPR kapittel V, som EUs standard personvernbestemmelser (SCC) eller en beslutning om tilstrekkelig
              beskyttelsesnivå. Hvilke leverandører det gjelder, står i listen over underleverandører.
            </p>
          ),
        },
        {
          h: "Bistand til kunden",
          body: (
            <>
              <p>
                Kunden kan selv hente ut og slette opplysninger om en gjest i dashbordet: på gjestens side finnes «Eksporter
                data» og «Slett/anonymiser gjest». Bookinger og beløp beholdes i anonymisert form fordi bokføringsloven krever
                oppbevaring av regnskapsmateriale i fem år.
              </p>
              <p>
                Får vi en henvendelse direkte fra en gjest om innsyn, retting eller sletting, sender vi den videre til kunden
                uten ugrunnet opphold og svarer ikke selv på kundens vegne. Vi bistår også, så langt det er rimelig, med
                vurdering av personvernkonsekvenser og forhåndsdrøfting med Datatilsynet når kunden trenger det.
              </p>
            </>
          ),
        },
        {
          h: "Avvik",
          body: (
            <p>
              Oppdager vi et brudd på personopplysningssikkerheten som gjelder kundens data, varsler vi kunden uten ugrunnet
              opphold etter at vi ble kjent med det. Varselet sendes til e-postadressen til kontoens eier og forteller hva som
              har skjedd, hvilke opplysninger og omtrent hvor mange registrerte det gjelder, sannsynlige følger og hva vi har
              gjort og foreslår å gjøre. Det er kunden som melder til Datatilsynet og de registrerte når det kreves.
            </p>
          ),
        },
        {
          h: "Dokumentasjon og revisjon",
          body: (
            <p>
              Vi gir kunden den informasjonen som trengs for å vise at pliktene i GDPR artikkel 28 er oppfylt. Kunden kan én
              gang i året, eller oftere ved et konkret avvik, be om en revisjon. Den avtales med minst 30 dagers varsel,
              gjennomføres i vanlig arbeidstid og slik at andre kunders data ikke blir tilgjengelige. Hver part dekker egne
              kostnader. Revisjon hos underleverandører skjer gjennom deres egne rapporter og sertifiseringer.
            </p>
          ),
        },
        {
          h: "Sletting og tilbakelevering",
          body: (
            <>
              <p>
                Kunden kan når som helst eksportere dataene sine fra dashbordet. Når avtalen avsluttes, kan kunden be om at
                dataene slettes eller utleveres. Vi sletter kundens gjestedata senest 90 dager etter at kontoen er avsluttet,
                med mindre lov pålegger oss å oppbevare dem lenger.
              </p>
              <p>
                Sikkerhetskopier overskrives etter databaseleverandørens vanlige rutine og brukes ikke til annet enn
                gjenoppretting i mellomtiden.
              </p>
            </>
          ),
        },
        {
          h: "Ansvar, varighet og lovvalg",
          body: (
            <>
              <p>
                Ansvarsbegrensningen i vilkårene gjelder også for denne avtalen, så langt loven tillater det. Den begrenser
                ikke de registrertes rettigheter etter GDPR artikkel 82.
              </p>
              <p>
                Avtalen gjelder så lenge vi behandler personopplysninger for kunden. Ved motstrid om behandling av
                personopplysninger går denne avtalen foran vilkårene. Avtalen reguleres av norsk rett, med samme verneting som
                vilkårene.
              </p>
              <p>
                Spørsmål om avtalen: <ContactRef locale="nb" email={contact} />.
              </p>
            </>
          ),
        },
      ]}
      after={
        <div className="mt-14 hidden print:block">
          <p className="text-sm text-ink/80">
            Avtalen gjelder uten signatur. Feltene under kan brukes av kunder som ønsker et signert eksemplar.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-10 text-sm">
            <div>
              <p className="font-semibold">Behandlingsansvarlig (kunden)</p>
              <p className="mt-12 border-t border-ink/40 pt-1">Sted, dato og signatur</p>
              <p className="mt-10 border-t border-ink/40 pt-1">Navn, virksomhet og org.nr.</p>
            </div>
            <div>
              <p className="font-semibold">Databehandler{company.legalName ? ` (${company.legalName})` : ""}</p>
              <p className="mt-12 border-t border-ink/40 pt-1">Sted, dato og signatur</p>
              <p className="mt-10 border-t border-ink/40 pt-1">Navn og rolle</p>
            </div>
          </div>
        </div>
      }
    />
  );
}
