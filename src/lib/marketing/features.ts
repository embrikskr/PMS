import type { PhotoKey } from "./images";

export type FeatureIcon =
  | "channels"
  | "calendar"
  | "inbox"
  | "ai"
  | "pricing"
  | "direct"
  | "payments"
  | "tasks"
  | "reports"
  | "owners"
  | "guide"
  | "locks";

export type Feature = {
  slug: string;
  icon: FeatureIcon;
  name: string;
  tagline: string;
  summary: string;
  photo: PhotoKey;
  group: "gjester" | "drift" | "okonomi";
  highlights: { title: string; text: string }[];
  steps?: string[];
  faq?: { q: string; a: string }[];
};

export const featureGroups = {
  gjester: { name: "Gjester og bookinger", text: "Alt fra første forespørsel til anmeldelsen etter utsjekk." },
  drift: { name: "Drift og distribusjon", text: "Kanaler, kalender og folka som holder enhetene i stand." },
  okonomi: { name: "Økonomi og innsikt", text: "Pris, betaling, eiere og tallene du trenger." },
} as const;

export const features: Feature[] = [
  {
    slug: "kanalstyring",
    icon: "channels",
    name: "Kanalstyring",
    tagline: "Én kalender for alle kanalene.",
    summary:
      "Koble Airbnb, Booking.com og Vrbo med kalenderlenker (iCal) i dag. Full tilkobling med priser og tilgjengelighet går via Channex.",
    photo: "fjordCabins",
    group: "drift",
    highlights: [
      { title: "Start med iCal på fem minutter", text: "Lim inn kalenderlenkene dine, så er du i gang i dag. Ingen godkjenning fra kanalene trengs." },
      { title: "Full tilkobling via Channex", text: "Channex er kanallaget vårt for toveis tilkobling med priser, tilgjengelighet og bookinger. Ta kontakt, så hjelper vi deg med oppsettet." },
      { title: "Lås datoer på tvers", text: "En booking på én kanal stenger datoene på de andre ved neste synkronisering." },
      { title: "Annonsetekst med Los", text: "Skriv beskrivelsen én gang, og la Los foreslå versjoner tilpasset hver kanal." },
    ],
    steps: ["Koble til kanalene dine", "Eksisterende bookinger hentes inn", "Sett regler for pris og minimumsnetter", "Kalenderne synkroniseres jevnlig"],
    faq: [
      { q: "Hva er forskjellen på iCal og Channex?", a: "iCal deler bare opptatt og ledig, og hentes med jevne mellomrom, vanligvis hvert 10.–15. minutt. Tilkobling via Channex sender priser, tilgjengelighet og bookinger fortløpende." },
      { q: "Kan jeg få dobbeltbookinger med iCal?", a: "Risikoen er liten, men den finnes i minuttene mellom synkroniseringene. Leier du ut mye i høysesong, anbefaler vi tilkobling via Channex." },
      { q: "Mister jeg anmeldelsene mine på Airbnb?", a: "Nei. Annonsene dine blir liggende som før. Vi kobler oss bare på de eksisterende annonsene." },
    ],
  },
  {
    slug: "kalender",
    icon: "calendar",
    name: "Multikalender",
    tagline: "Hele sesongen for alle enhetene, på én skjerm.",
    summary: "Se alle enhetene dine i én tidslinje. Blokker datoer og se bookingene fra alle kanaler på samme sted.",
    photo: "snowCabin",
    group: "drift",
    highlights: [
      { title: "Tidslinje for alle enheter", text: "Rader per enhet, farger per kanal. Du ser hull i belegget før de koster deg penger." },
      { title: "Blokker datoer", text: "Skal du eller eieren bruke stedet selv, blokkerer du datoene i kalenderen." },
      { title: "Ferier og høytider", text: "Helligdager og ferieuker er lagt inn, slik at du kan prise riktig." },
      { title: "Alle kanaler samlet", text: "Bookinger fra Airbnb, Booking.com, Vrbo og din egen bookingside i samme kalender." },
    ],
  },
  {
    slug: "innboks",
    icon: "inbox",
    name: "Innboks",
    tagline: "Gjestemeldingene samlet på ett sted.",
    summary:
      "Meldinger fra bookingkanalene og fra gjester som har booket direkte, samlet i én innboks. Los foreslår svar på gjestens eget språk.",
    photo: "bedLaptop",
    group: "gjester",
    highlights: [
      { title: "Én tråd per gjest", text: "Samtalen med gjesten ligger sammen med bookingen." },
      { title: "Automatiske meldinger", text: "Velkomst, innsjekkinfo, påminnelse om utsjekk og takk for oppholdet, sendt til riktig tid." },
      { title: "Oversettelse", text: "Gjesten skriver tysk, du svarer norsk, og Los oversetter begge veier." },
      { title: "Los foreslår svar", text: "Los skriver et utkast fra gjesteguiden og husreglene. Du sender det, eller endrer det først." },
    ],
    faq: [
      { q: "Hvilke meldinger kommer inn i innboksen?", a: "Meldinger fra gjester som har booket direkte hos deg, og meldinger fra kanaler som er koblet til via Channex. Med bare iCal-tilkobling kommer ikke kanalens meldinger inn." },
    ],
  },
  {
    slug: "ai",
    icon: "ai",
    name: "Los – AI-assistenten",
    tagline: "En los som kjenner utleiestedene dine.",
    summary:
      "Los foreslår svar til gjester, priser og annonsetekster, og oppsummerer driften. På Forslag godkjenner du alt. På Halvautomatisk svarer Los selv på enkle spørsmål.",
    photo: "auroraCabin",
    group: "gjester",
    highlights: [
      { title: "Svarer med dine fakta", text: "Los leser husreglene og gjesteguiden, og sier fra når den ikke vet svaret." },
      { title: "To nivåer", text: "Forslag: Los spør alltid før noe sendes. Halvautomatisk: Los svarer selv på enkle spørsmål som wifi og innsjekk." },
      { title: "Spør om driften", text: "«Hvor mye tjente Canal Loft i juli?» eller «Hvem vasker før helgen?» Los svarer fra dataene dine." },
      { title: "Ikke til trening", text: "Los kjører på Claude fra Anthropic. Gjesteopplysninger brukes ikke til å trene modeller." },
    ],
  },
  {
    slug: "dynamisk-prising",
    icon: "pricing",
    name: "Dynamisk prising",
    tagline: "Prisforslag per natt, uten regneark.",
    summary:
      "Få prisforslag per natt ut fra sesong, helligdager, ferieuker og belegg. Du setter minste- og høyestepris, og bestemmer selv hva som tas i bruk.",
    photo: "lofotenCabin",
    group: "okonomi",
    highlights: [
      { title: "Nordiske sesonger", text: "Vinterferie, påske, fellesferie og jul er lagt inn." },
      { title: "Belegg", text: "Prisen justeres etter hvor fullt det er i perioden." },
      { title: "Siste liten", text: "Senk prisen automatisk for ledige netter nær ankomst." },
      { title: "Gulv og tak", text: "Sett minste- og høyestepris per enhet. Forslagene holder seg innenfor." },
    ],
  },
  {
    slug: "direktebooking",
    icon: "direct",
    name: "Direktebooking",
    tagline: "Din egen bookingside. Lavt gebyr.",
    summary:
      "Få en bookingside med kortbetaling, uten provisjon til Airbnb eller Booking.com. Gebyret er 1 % på Start, 0,5 % på Proff og 0 % på Byrå. Kortgebyr kommer i tillegg.",
    photo: "stiltHouse",
    group: "gjester",
    highlights: [
      { title: "Klar på minutter", text: "Bilder, tekster og priser hentes fra enhetene du har lagt inn." },
      { title: "Kort, Apple Pay og Google Pay", text: "Trygg betaling via Stripe, rett på bookingsiden." },
      { title: "Eget domene", text: "Bruk ditt eget domene, eller adressen du får hos oss." },
      { title: "Flere språk", text: "Bookingsiden vises på gjestens språk." },
    ],
  },
  {
    slug: "betaling",
    icon: "payments",
    name: "Betaling og oppgjør",
    tagline: "Kortbetaling og oppgjør, samlet.",
    summary: "Ta betalt med kort og lag oppgjør til eiere. Alle beløp kobles til riktig booking.",
    photo: "workspace",
    group: "okonomi",
    highlights: [
      { title: "Kortbetaling via Stripe", text: "Gjestene betaler med kort, Apple Pay eller Google Pay. Pengene utbetales fra Stripe til kontoen din." },
      { title: "Betalingslenker", text: "Send gjesten en lenke for å betale booking eller tillegg." },
      { title: "Tillegg i bookingen", text: "Selg sengetøy, sen utsjekk, vedsekk eller el-billading som tillegg." },
      { title: "Klar for regnskap", text: "Eksporter bilag som CSV-fil til Fiken og Tripletex, med MVA." },
    ],
  },
  {
    slug: "renhold-og-oppgaver",
    icon: "tasks",
    name: "Renhold og oppgaver",
    tagline: "Vaskehjelpen vet hva, hvor og når.",
    summary: "Oppgaver lages automatisk ved hver utsjekk. Renholdere får dem på mobilen, med sjekkliste.",
    photo: "bedroom",
    group: "drift",
    highlights: [
      { title: "Automatisk planlegging", text: "Utsjekk lager en vaskeoppgave med tidspunkt." },
      { title: "Egen side for renholderen", text: "Renholderen åpner oppgavene på mobilen via en lenke, uten innlogging." },
      { title: "Eksterne leverandører", text: "Vaskebyrået ser oppgavene sine, ikke gjestedata eller økonomi." },
      { title: "Andre oppgaver", text: "Lag oppgaver for vedlikehold og påfyll ved siden av vasken." },
    ],
  },
  {
    slug: "rapporter",
    icon: "reports",
    name: "Rapporter og innsikt",
    tagline: "Belegg, inntekt og ADR, uten Excel.",
    summary: "Se hvordan hver enhet og hver kanal presterer.",
    photo: "harbourHouses",
    group: "okonomi",
    highlights: [
      { title: "Nøkkeltall", text: "Belegg, snittpris (ADR) og inntekt per kanal." },
      { title: "Per enhet", text: "Se hvilke enheter som går bra, og hvilke som har ledige netter." },
      { title: "Tall til skattemeldingen", text: "Oversikt over leieinntekter og kostnader per år." },
      { title: "Eksport", text: "Last ned som CSV-fil når regnskapsføreren spør." },
    ],
  },
  {
    slug: "eierportal",
    icon: "owners",
    name: "Eierportal",
    tagline: "For deg som leier ut på vegne av andre.",
    summary: "Gi eierne innsyn i bookinger, inntekter og oppgjør, uten å gi bort nøklene til hele systemet.",
    photo: "redHouse",
    group: "okonomi",
    highlights: [
      { title: "Eieroppgjør", text: "Provisjon og kostnader trekkes fra, og oppgjøret regnes ut per eier." },
      { title: "Eiere ser bare sitt", text: "Bookinger og inntekter for kun deres enheter." },
      { title: "Egen innlogging", text: "Eieren logger inn i portalen og ser oppgjørene sine der." },
    ],
  },
  {
    slug: "gjesteguide",
    icon: "guide",
    name: "Digital gjesteguide",
    tagline: "Alt gjesten lurer på, før de rekker å spørre.",
    summary: "En mobilvennlig guide med veibeskrivelse, wifi, hvordan badstua fyres og hvor nærmeste butikk er.",
    photo: "fireplace",
    group: "gjester",
    highlights: [
      { title: "Alt i én lenke", text: "Veibeskrivelse, wifi, husregler og innsjekkinfo samlet." },
      { title: "Lokale tips", text: "Turstier, skiløyper, restauranter og nærmeste ladestasjon." },
      { title: "Flere språk", text: "Guiden kan vises på gjestens språk." },
      { title: "Tillegg", text: "Gjesten kan bestille tillegg som sen utsjekk eller ved til peisen på en egen side." },
    ],
  },
  {
    slug: "smartlas",
    icon: "locks",
    name: "Smartlås (kommer snart)",
    tagline: "Egen kode til hver gjest. Kommer snart.",
    summary: "Vi jobber med kobling til smartlåser, der hver gjest får en egen kode som bare virker under oppholdet. Funksjonen er ikke klar ennå.",
    photo: "armchair",
    group: "drift",
    highlights: [
      { title: "Ikke klar ennå", text: "Smartlås er under utvikling og kan ikke brukes i dag. Si fra hvis du vil ha beskjed når den er klar." },
      { title: "Planlagt: kode per booking", text: "Koden lages for oppholdet og slutter å virke etter utsjekk." },
      { title: "Planlagt: koder til renhold", text: "Renholderen får tilgang når de har en oppgave." },
    ],
  },
];

export const getFeature = (slug: string) => features.find((f) => f.slug === slug);
