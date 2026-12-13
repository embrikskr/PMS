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
  { slug: "betaling", title: "Betaling", text: "Kortbetaling og utbetalinger." },
  { slug: "drift", title: "Renhold og drift", text: "Oppgaver og sjekklister." },
  { slug: "konto", title: "Konto og personvern", text: "Abonnement, faktura og GDPR." },
] as const;

export const helpArticles: HelpArticle[] = [
  {
    slug: "opprett-konto-og-forste-enhet",
    topic: "kom-i-gang",
    title: "Opprett konto og første enhet",
    intro: "Vi tar inn nye kunder etter avtale. Du sender en forespørsel, og får en personlig lenke for å opprette kontoen.",
    steps: [
      "Gå til «Bli kunde» og fyll inn navn, e-post og hvor mange enheter du har.",
      "Vi tar kontakt og sender deg en lenke. Åpne den og velg passord.",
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
      "Skriv inn e-postadressen og velg en rolle, for eksempel administrator, ansatt eller renholder.",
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
      { h: "Hva med dobbeltbookinger?", p: "Risikoen er liten, men den finnes i minuttene mellom synkroniseringene. Leier du ut mye i høysesong, anbefaler vi full tilkobling via Channex, som oppdaterer kanalene fortløpende." },
    ],
  },
  {
    slug: "bytt-fra-ical-til-api",
    topic: "kanaler",
    title: "Fra iCal til full tilkobling via Channex",
    intro: "Med full tilkobling sendes priser, tilgjengelighet og bookinger mellom Fjordly og kanalene fortløpende. Tilkoblingen går via Channex, som er kanallaget vårt.",
    sections: [
      { h: "Slik kommer du i gang", p: "Ta kontakt med oss, så setter vi opp tilkoblingen sammen med deg. Du logger inn hos kanalen og godkjenner tilkoblingen, og hver annonse kobles til riktig enhet." },
      { h: "Hva skjer med iCal-lenkene?", p: "iCal virker som før til den nye tilkoblingen er på plass. Når en kanal er koblet til via Channex, fjerner du iCal-lenken for den kanalen, så bookingene ikke kommer inn to ganger." },
    ],
    tip: "Full tilkobling via Channex er med i Proff og Byrå. Start bruker iCal.",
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
    intro: "Los har to nivåer: Forslag og Halvautomatisk. Du bestemmer hvilket som brukes.",
    sections: [
      { h: "Forslag", p: "Los skriver et utkast til hvert svar og spør alltid før noe sendes. Du ser utkastet i innboksen og trykker «Send» eller endrer det først. Dette er standard." },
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
      "Velg «Velkomst» og skriv teksten. Bruk feltene for gjestens navn og innsjekktid.",
      "Velg når den skal sendes, for eksempel to dager før ankomst kl. 12.",
      "Lagre. Meldingen sendes automatisk til gjester med nye bookinger.",
    ],
  },
  {
    slug: "oversettelse-av-meldinger",
    topic: "los",
    title: "Oversettelse av meldinger",
    intro: "Skriver gjesten på et annet språk, ser du både originalen og en oversettelse i innboksen.",
    sections: [
      { h: "Når du svarer", p: "Skriv på norsk som vanlig. Los oversetter svaret til gjestens språk før det sendes, og du ser begge versjonene." },
      { h: "Hvilke språk?", p: "Los håndterer de fleste store språk, blant annet engelsk, tysk, fransk, spansk, nederlandsk, italiensk, polsk og de nordiske språkene." },
    ],
  },
  {
    slug: "aktiver-kortbetaling",
    topic: "betaling",
    title: "Aktiver kortbetaling",
    intro: "Med kortbetaling kan gjester som booker direkte betale med kort, Apple Pay eller Google Pay.",
    steps: [
      "Gå til «Innstillinger» og «Betaling».",
      "Velg «Koble til Stripe» og fyll inn opplysningene om selskapet og kontonummeret ditt hos Stripe.",
      "Når Stripe har godkjent kontoen, slår du på kortbetaling for direktebookingsiden din.",
    ],
    tip: "Kortgebyret kommer i tillegg og trekkes av Stripe. Fjordly tar 1 % per direktebooking på Start, 0,5 % på Proff og 0 % på Byrå.",
  },
  {
    slug: "nar-kommer-utbetalingen",
    topic: "betaling",
    title: "Når kommer utbetalingen?",
    intro: "Det kommer an på hvor gjesten har betalt.",
    sections: [
      { h: "Airbnb, Booking.com og Vrbo", p: "Kanalene betaler ut etter sine egne regler, ofte rundt innsjekk. Fjordly viser forventet utbetaling per booking." },
      { h: "Direktebookinger", p: "Kortbetalinger utbetales fra Stripe til kontoen din, vanligvis innen noen virkedager." },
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
      "Renholderen ser oppgaven på mobilen med tidspunkt og sjekkliste.",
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
      "Koble sjekklisten til en vaskeregel eller en enhet.",
    ],
  },
  {
    slug: "endre-abonnement",
    topic: "konto",
    title: "Endre abonnement",
    intro: "Du kan bytte plan eller endre antall enheter når du vil.",
    steps: [
      "Gå til «Innstillinger» og «Abonnement».",
      "Har du 1–3 enheter (Start), kan du endre antall direkte. Prisen er 149 kr per enhet per måned og justeres fra neste faktura.",
      "Får du flere enn tre enheter, ber du om tilbud på Proff eller Byrå.",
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
    intro: "Gjester har rett til å be om at opplysningene deres slettes.",
    steps: [
      "Søk opp gjesten under «Gjester».",
      "Be om sletting for gjesten. Navn, kontaktinfo og meldinger slettes eller anonymiseres.",
      "Bookingen beholdes uten personopplysninger, fordi regnskapsloven krever at salget kan dokumenteres.",
    ],
    tip: "Les mer om hvordan vi behandler data i personvernerklæringen.",
  },
];

export const getHelpArticle = (slug: string) => helpArticles.find((a) => a.slug === slug);
