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
  { slug: "los", title: "Polaris AI og meldinger", text: "Automatiske meldinger og AI-svar." },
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
      "Fortsett med å koble kanalene, se «Koble Airbnb, Booking.com og Vrbo».",
    ],
    tip: "En enhet er alt som kan bookes for seg. Leier du ut en leilighet og en hybel i samme hus hver for seg, lager du to enheter.",
  },
  {
    slug: "koble-kanalene",
    topic: "kom-i-gang",
    title: "Koble Airbnb, Booking.com og Vrbo",
    intro: "Vi kobler kanalene sammen med deg når kontoen er opprettet. Etterpå holdes kalender, priser og tilgjengelighet like på alle kanaler.",
    steps: [
      "Gi oss beskjed om hvilke kanaler du bruker, og hvilke annonser som hører til hvilken enhet.",
      "Logg inn hos kanalen og godkjenn tilkoblingen når du får beskjed fra oss.",
      "Vi kobler hver annonse til riktig enhet, og fremtidige bookinger hentes inn i kalenderen.",
      "Se over kalenderen og prisene før du begynner å endre dem herfra.",
    ],
    tip: "Bruker du flere kanaler enn disse tre? Si fra, så ser vi på dem samtidig.",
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
    slug: "hvor-ofte-oppdateres-kalenderen",
    topic: "kanaler",
    title: "Hvor ofte oppdateres kalenderen?",
    intro: "Bookinger, priser og tilgjengelighet sendes fortløpende mellom Northguest og kanalene.",
    sections: [
      { h: "Hva skjer når det kommer en booking?", p: "Bookingen legges i kalenderen, og datoene stenges på de andre kanalene." },
      { h: "Hva med dobbeltbookinger?", p: "Skulle to bookinger likevel overlappe, får du varsel med en gang, så du kan rydde opp før gjestene kommer." },
    ],
  },
  {
    slug: "blokker-datoer-for-eier",
    topic: "kanaler",
    title: "Blokker datoer for eier",
    intro: "Skal du eller eieren bruke stedet selv, blokkerer du datoene i kalenderen, så stenges de på alle kanaler.",
    steps: [
      "Åpne kalenderen og marker datoene ved å dra over dem.",
      "Velg «Blokker» og skriv gjerne en grunn, for eksempel «Eier bruker».",
      "Blokkeringen sendes til alle tilkoblede kanaler.",
    ],
  },
  {
    slug: "velg-hvor-mye-los-skal-gjore",
    topic: "los",
    title: "Velg hvor mye Polaris AI skal gjøre selv",
    intro: "Polaris AI har to nivåer: «Forslag» og «Halvautomatisk». Du bestemmer hvilket som brukes.",
    sections: [
      { h: "Forslag", p: "Polaris AI skriver et utkast til hvert svar og spør alltid før noe sendes. Du ser utkastet i innboksen og trykker «Send» eller endrer det først. Dette er standard." },
      { h: "Halvautomatisk", p: "Polaris AI svarer selv på enkle spørsmål, som innsjekk, wifi og parkering. Alt annet, og alt den er usikker på, venter på deg." },
      { h: "Av", p: "Polaris AI skriver ingenting. Automatiske meldinger fra malene dine sendes fortsatt." },
    ],
    tip: "Polaris AI svarer bare ut fra det som står i gjesteguiden og husreglene dine. Vet den ikke svaret, sier den fra i stedet for å gjette.",
  },
  {
    slug: "lag-en-velkomstmelding",
    topic: "los",
    title: "Lag en velkomstmelding",
    intro: "En god velkomstmelding sparer deg for mange spørsmål. Northguest sender den automatisk før innsjekk.",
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
      { h: "Når du svarer", p: "Skriv på norsk som vanlig. Polaris AI oversetter svaret til gjestens språk før det sendes, og du ser begge versjonene." },
      { h: "Hvilke språk?", p: "Polaris AI håndterer de fleste store språk, blant annet engelsk, tysk, fransk, spansk, nederlandsk, italiensk, polsk og de nordiske språkene." },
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
    tip: "Kortgebyret kommer i tillegg og trekkes av Stripe. Northguest tar 2 % per direktebooking på Start, 1 % på Proff og 0,5 % på Byrå.",
  },
  {
    slug: "nar-kommer-utbetalingen",
    topic: "betaling",
    title: "Når kommer utbetalingen?",
    intro: "Det kommer an på hvor gjesten har betalt.",
    sections: [
      { h: "Airbnb, Booking.com og Vrbo", p: "Kanalene betaler ut etter sine egne regler, ofte rundt innsjekk. Northguest viser forventet utbetaling per booking." },
      { h: "Direktebookinger", p: "Kortbetalinger utbetales fra Stripe til kontoen din, vanligvis innen noen virkedager." },
    ],
  },
  {
    slug: "automatisk-vask-etter-utsjekk",
    topic: "drift",
    title: "Automatisk vask etter utsjekk",
    intro: "Northguest kan lage en vaskeoppgave hver gang en gjest sjekker ut, og gi den til riktig renholder.",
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
      "Har du 1–3 enheter (Start), kan du endre antall direkte. Prisen er 299 kr per enhet per måned og justeres fra neste faktura.",
      "Får du flere enn tre enheter, ber du om tilbud på Proff eller Byrå.",
    ],
  },
  {
    slug: "last-ned-faktura",
    topic: "konto",
    title: "Last ned faktura",
    intro: "Alle fakturaer ligger i Northguest og kan lastes ned som PDF.",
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
      "Bookingen beholdes uten personopplysninger, fordi bokføringsloven krever at salget kan dokumenteres.",
    ],
    tip: "Les mer om hvordan vi behandler data i personvernerklæringen.",
  },
];

export const getHelpArticle = (slug: string) => helpArticles.find((a) => a.slug === slug);
