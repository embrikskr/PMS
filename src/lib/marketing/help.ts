/**
 * Artikler i hjelpesenteret (/hjelp/[slug]). Foreløpig bare på norsk.
 * Hold dem korte og konkrete, og oppdater dem når funksjonene endrer seg.
 */
export type HelpArticle = {
  slug: string;
  topic: string;
  title: string;
  intro: string;
  steps?: string[];
  sections?: { h: string; p: string }[];
  tip?: string;
};

export const helpTopics = [
  { slug: "kom-i-gang", title: "Kom i gang", text: "Opprett konto, legg inn første enhet og koble kanaler." },
  { slug: "kanaler", title: "Kanaler og kalender", text: "Synkronisering, blokkeringer og minimumsnetter." },
  { slug: "los", title: "Los og meldinger", text: "Automatiske meldinger og AI-svar." },
  { slug: "betaling", title: "Betaling", text: "Vipps, kort, depositum og utbetalinger." },
  { slug: "drift", title: "Renhold og drift", text: "Oppgaver, sjekklister og smartlåser." },
  { slug: "konto", title: "Konto og personvern", text: "Abonnement, faktura og GDPR." },
] as const;

export const helpArticles: HelpArticle[] = [
  {
    slug: "opprett-konto-og-forste-enhet",
    topic: "kom-i-gang",
    title: "Opprett konto og første enhet",
    intro: "Det tar et par minutter å komme i gang. Du trenger bare e-post og informasjon om stedet du leier ut.",
    steps: [
      "Gå til «Kom i gang» og fyll inn navn, e-post og hvor mange enheter du har.",
      "Bekreft e-posten via lenken vi sender deg.",
      "Velg «Ny enhet» i dashboardet. Gi enheten et navn, adresse, antall soverom og maks antall gjester.",
      "Legg inn innsjekk- og utsjekktid. Disse brukes i meldinger og i gjesteguiden.",
      "Fortsett med å koble kanalene, se «Koble Airbnb med iCal».",
    ],
    tip: "En enhet er alt som kan bookes for seg. Leier du ut en leilighet og en hybel i samme hus hver for seg, lager du to enheter.",
  },
  {
    slug: "koble-airbnb-med-ical",
    topic: "kom-i-gang",
    title: "Koble Airbnb med iCal",
    intro: "iCal er den raskeste måten å få Airbnb-bookingene inn i Fjordly på. Den fungerer uten avtale med Airbnb og er klar på noen minutter.",
    steps: [
      "I Airbnb: åpne annonsen, gå til «Tilgjengelighet» og velg «Koble til kalendere».",
      "Kopier lenken under «Eksporter kalender».",
      "I Fjordly: åpne enheten, velg «Kanaler» og «Legg til iCal-lenke». Lim inn lenken og velg Airbnb.",
      "Kopier Fjordly-lenken som vises, og lim den inn under «Importer kalender» i Airbnb. Da blokkeres datoer som er booket andre steder.",
    ],
    tip: "Gjør det samme for Booking.com og Vrbo. Alle kanalene leser da den samme kalenderen.",
  },
  {
    slug: "inviter-teamet",
    topic: "kom-i-gang",
    title: "Inviter teamet ditt",
    intro: "Du kan gi kollegaer, renholdere og regnskapsfører tilgang uten å dele passordet ditt.",
    steps: [
      "Gå til «Innstillinger» og «Team».",
      "Skriv inn e-postadressen og velg en rolle: eier, gjestekontakt, renhold eller regnskap.",
      "Personen får en invitasjon på e-post og lager sitt eget passord.",
    ],
    tip: "Renholdere ser bare oppgavene sine og enhetene de skal vaske, ikke gjester eller økonomi.",
  },
  {
    slug: "hvor-ofte-synkroniseres-ical",
    topic: "kanaler",
    title: "Hvor ofte synkroniseres iCal?",
    intro: "Fjordly henter iCal-kalenderne fra kanalene jevnlig, vanligvis hvert 10.–15. minutt.",
    sections: [
      { h: "Hvorfor ikke med en gang?", p: "iCal er et enkelt format der hver kanal publiserer en fil som andre leser. Kanalene oppdaterer filen sin med ujevne mellomrom, så det kan gå noen minutter før en ny booking vises overalt." },
      { h: "Hva med dobbeltbookinger?", p: "Risikoen er liten, men den finnes i de få minuttene mellom synkroniseringene. Leier du ut mye i høysesong, anbefaler vi API-tilkobling, som oppdaterer kanalene med en gang." },
    ],
  },
  {
    slug: "bytt-fra-ical-til-api",
    topic: "kanaler",
    title: "Bytt fra iCal til API",
    intro: "Med API-tilkobling sendes priser, tilgjengelighet og bookinger direkte mellom Fjordly og kanalene, uten forsinkelse.",
    steps: [
      "Gå til «Kanaler» og velg «Koble med API» for kanalen du vil bytte.",
      "Logg inn hos kanalen og godkjenn tilkoblingen.",
      "Koble hver annonse til riktig enhet i Fjordly.",
      "Når alt er koblet, fjerner Fjordly de gamle iCal-lenkene for deg.",
    ],
    tip: "API-tilkobling er med i Proff og Byrå. Ta kontakt hvis du vil prøve den først.",
  },
  {
    slug: "blokker-datoer-for-eier",
    topic: "kanaler",
    title: "Blokker datoer for eier",
    intro: "Skal du eller eieren bruke stedet selv, blokkerer du datoene i kalenderen, så stenges de på alle kanaler.",
    steps: [
      "Åpne kalenderen og marker datoene ved å dra over dem.",
      "Velg «Blokker» og skriv gjerne en grunn, for eksempel «Eier bruker».",
      "Blokkeringen sendes til alle tilkoblede kanaler ved neste synkronisering.",
    ],
  },
  {
    slug: "velg-hvor-mye-los-skal-gjore",
    topic: "los",
    title: "Velg hvor mye Los skal gjøre selv",
    intro: "Los kan foreslå svar som du godkjenner, eller svare gjestene selv. Du bestemmer.",
    sections: [
      { h: "Forslag", p: "Los skriver et utkast til hvert svar. Du ser det i innboksen og trykker «Send» eller endrer det først. Dette er standard." },
      { h: "Halvautomatisk", p: "Los svarer selv på enkle spørsmål, som innsjekk, wifi og parkering. Alt annet, og alt den er usikker på, venter på deg." },
      { h: "Av", p: "Los skriver ingenting. Automatiske meldinger fra malene dine sendes fortsatt." },
    ],
    tip: "Los svarer bare ut fra det som står i gjesteguiden og husreglene dine. Vet den ikke svaret, sier den fra i stedet for å gjette.",
  },
  {
    slug: "lag-en-velkomstmelding",
    topic: "los",
    title: "Lag en velkomstmelding",
    intro: "En god velkomstmelding sparer deg for mange spørsmål. Fjordly sender den automatisk før innsjekk.",
    steps: [
      "Gå til «Meldinger» og «Maler».",
      "Velg «Velkomst» og skriv teksten. Bruk feltene for gjestens navn, innsjekktid og dørkode.",
      "Velg når den skal sendes, for eksempel to dager før ankomst kl. 12.",
      "Lagre. Meldingen sendes på gjestens språk.",
    ],
  },
  {
    slug: "oversettelse-av-meldinger",
    topic: "los",
    title: "Oversettelse av meldinger",
    intro: "Skriver gjesten på et annet språk, ser du både originalen og en oversettelse i innboksen.",
    sections: [
      { h: "Når du svarer", p: "Skriv på norsk som vanlig. Los oversetter svaret til gjestens språk før det sendes, og du ser begge versjonene." },
      { h: "Hvilke språk?", p: "Los håndterer over 30 språk, blant annet engelsk, tysk, fransk, spansk, nederlandsk, italiensk, polsk og alle de nordiske språkene." },
    ],
  },
  {
    slug: "aktiver-vipps-mobilepay",
    topic: "betaling",
    title: "Aktiver Vipps MobilePay",
    intro: "Med Vipps MobilePay kan gjester som booker direkte betale med mobilen.",
    steps: [
      "Du trenger en Vipps MobilePay-avtale for bedrift. Har du ikke det, søker du hos Vipps MobilePay.",
      "I Fjordly: gå til «Betaling» og velg «Koble Vipps MobilePay».",
      "Logg inn med BankID og godkjenn tilkoblingen.",
      "Slå på Vipps MobilePay for direktebookingsiden din.",
    ],
    tip: "Gebyret til Vipps MobilePay trekkes av dem. Fjordly tar 1 % per direktebooking på Start, 0,5 % på Proff og 0 % på Byrå.",
  },
  {
    slug: "depositum-ved-ankomst",
    topic: "betaling",
    title: "Depositum ved ankomst",
    intro: "Du kan reservere et depositum på gjestens kort før ankomst, og frigi det automatisk etter utsjekk.",
    steps: [
      "Gå til «Betaling» og «Depositum».",
      "Velg beløp og hvor mange dager før ankomst det skal reserveres.",
      "Velg hvor lenge etter utsjekk det skal frigis hvis alt er i orden.",
    ],
    tip: "Depositum fungerer på direktebookinger. Bookinger via Airbnb og Booking.com følger kanalens egne regler.",
  },
  {
    slug: "nar-kommer-utbetalingen",
    topic: "betaling",
    title: "Når kommer utbetalingen?",
    intro: "Det kommer an på hvor gjesten har betalt.",
    sections: [
      { h: "Airbnb, Booking.com og Vrbo", p: "Kanalene betaler ut etter sine egne regler, ofte rundt innsjekk. Fjordly viser forventet utbetaling per booking." },
      { h: "Direktebookinger", p: "Betaling med kort og Vipps MobilePay utbetales fra betalingsleverandøren til kontoen din, vanligvis innen noen virkedager." },
    ],
  },
  {
    slug: "automatisk-vask-etter-utsjekk",
    topic: "drift",
    title: "Automatisk vask etter utsjekk",
    intro: "Fjordly kan lage en vaskeoppgave hver gang en gjest sjekker ut, og gi den til riktig renholder.",
    steps: [
      "Gå til «Renhold» og «Regler».",
      "Velg «Ny regel: vask ved utsjekk» og hvilke enheter den gjelder.",
      "Velg renholder eller vaskebyrå, og legg til en sjekkliste.",
      "Renholderen får oppgaven på mobilen med tidspunkt og sjekkliste.",
    ],
  },
  {
    slug: "gi-vaskebyraet-tilgang",
    topic: "drift",
    title: "Gi vaskebyrået tilgang",
    intro: "Et vaskebyrå kan få sin egen innlogging og se bare oppgavene de skal gjøre.",
    steps: [
      "Gå til «Innstillinger» og «Team», og velg «Inviter».",
      "Velg rollen «Renhold» og skriv inn e-posten til byrået.",
      "Velg hvilke enheter de skal ha tilgang til.",
    ],
    tip: "Byrået ser ikke gjestenes navn, telefonnummer eller betalinger.",
  },
  {
    slug: "lag-en-sjekkliste",
    topic: "drift",
    title: "Lag en sjekkliste",
    intro: "Sjekklister gjør at vasken blir lik hver gang, uansett hvem som gjør den.",
    steps: [
      "Gå til «Renhold» og «Sjekklister», og velg «Ny sjekkliste».",
      "Legg til punktene, for eksempel «Bytt sengetøy» og «Fyll på kaffe».",
      "Kryss av for punkter som krever bilde, så renholderen tar et bilde når det er gjort.",
      "Koble sjekklisten til en vaskeregel eller en enhet.",
    ],
  },
  {
    slug: "endre-abonnement",
    topic: "konto",
    title: "Endre abonnement",
    intro: "Du kan bytte pakke eller endre antall enheter når du vil.",
    steps: [
      "Gå til «Innstillinger» og «Abonnement».",
      "Har du 1–3 enheter, kan du endre antall direkte. Prisen justeres fra neste faktura.",
      "Får du flere enn tre enheter, tar vi kontakt og lager et tilbud på Proff.",
    ],
  },
  {
    slug: "last-ned-faktura",
    topic: "konto",
    title: "Last ned faktura",
    intro: "Alle fakturaer ligger i Fjordly og kan lastes ned som PDF.",
    steps: ["Gå til «Innstillinger» og «Abonnement».", "Velg «Fakturaer» og trykk på fakturaen du vil laste ned."],
  },
  {
    slug: "slett-gjestedata",
    topic: "konto",
    title: "Slett gjestedata",
    intro: "Gjester har rett til å be om at opplysningene deres slettes. Fjordly gjør det enkelt.",
    steps: [
      "Søk opp gjesten under «Gjester».",
      "Velg «Slett persondata». Navn, kontaktinfo og meldinger slettes.",
      "Bookingen beholdes uten personopplysninger, fordi regnskapsloven krever at salget kan dokumenteres.",
    ],
    tip: "Les mer om hvordan vi behandler data i personvernerklæringen.",
  },
];

export const getHelpArticle = (slug: string) => helpArticles.find((a) => a.slug === slug);
