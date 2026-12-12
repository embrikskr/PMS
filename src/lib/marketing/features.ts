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
    tagline: "Én kalender. Alle kanaler. Null dobbeltbookinger.",
    summary:
      "Koble Airbnb, Booking.com, Vrbo, Expedia og egen nettside. Priser, tilgjengelighet og bookinger synkroniseres automatisk.",
    photo: "fjordCabins",
    group: "drift",
    highlights: [
      { title: "Start med iCal på fem minutter", text: "Lim inn kalenderlenkene dine, så er du i gang i dag. Ingen godkjenning fra kanalene trengs." },
      { title: "Oppgrader til API-tilkobling", text: "Når du er klar, flytter vi deg til full toveis tilkobling med priser, restriksjoner og meldinger. Samme oppsett, ingen ny jobb." },
      { title: "Lås datoer på tvers", text: "En booking på én kanal stenger datoene på alle andre i løpet av sekunder, ikke timer." },
      { title: "Felles annonsetekst", text: "Skriv beskrivelsen én gang på norsk, og la Los oversette og tilpasse den til hver kanal." },
    ],
    steps: ["Koble til kanalene dine", "Fjordly henter eksisterende bookinger", "Sett regler for pris og minimumsnetter", "Alt holdes i synk automatisk"],
    faq: [
      { q: "Hva er forskjellen på iCal og API?", a: "iCal deler bare opptatt/ledig, og oppdateres hvert 5.–30. minutt. API-tilkobling sender priser, restriksjoner, gjestedata og meldinger begge veier i sanntid." },
      { q: "Mister jeg anmeldelsene mine på Airbnb?", a: "Nei. Annonsene dine blir liggende som før. Fjordly kobler seg på de eksisterende annonsene." },
    ],
  },
  {
    slug: "kalender",
    icon: "calendar",
    name: "Multikalender",
    tagline: "Hele sesongen for alle enhetene, på én skjerm.",
    summary:
      "Se alle enhetene dine i én tidslinje. Dra for å flytte opphold, blokker datoer og se renholdet på samme sted.",
    photo: "snowCabin",
    group: "drift",
    highlights: [
      { title: "Tidslinje for alle enheter", text: "Rader per enhet, farger per kanal. Du ser hull i belegget før de koster deg penger." },
      { title: "Dra og slipp", text: "Flytt et opphold til en annen enhet med musa. Gjest og kanal oppdateres automatisk." },
      { title: "Ferier og høytider", text: "Norske, svenske og danske helligdager, vinterferie og påske er lagt inn, slik at du kan prise riktig." },
      { title: "Eierblokkeringer", text: "Eiere kan blokkere egne uker i eierportalen uten å ringe deg." },
    ],
  },
  {
    slug: "innboks",
    icon: "inbox",
    name: "Felles innboks",
    tagline: "Alle gjestemeldinger samlet, uansett kanal.",
    summary:
      "Meldinger fra Airbnb, Booking.com, Vrbo og gjester som har booket direkte, samlet i én innboks. Los foreslår svar på gjestens eget språk.",
    photo: "bedLaptop",
    group: "gjester",
    highlights: [
      { title: "Én tråd per gjest", text: "Hele historikken med gjesten, uansett hvor de skrev, sammen med bookingen." },
      { title: "Automatiske meldinger", text: "Velkomst, innsjekkinfo, påminnelse om utsjekk og takk for oppholdet, sendt til riktig tid." },
      { title: "Svar på alle språk", text: "Gjesten skriver tysk, du svarer norsk, gjesten leser tysk." },
      { title: "Delegér til teamet", text: "Tildel samtaler til kollegaer, legg igjen interne notater og se hvem som svarer." },
    ],
  },
  {
    slug: "ai",
    icon: "ai",
    name: "Los – AI-assistenten",
    tagline: "En los som kjenner utleiestedene dine like godt som deg.",
    summary:
      "Los svarer gjester, foreslår priser, skriver annonsetekster og oppsummerer driften. Du godkjenner, eller lar den svare selv på enkle spørsmål.",
    photo: "auroraCabin",
    group: "gjester",
    highlights: [
      { title: "Svarer med dine fakta", text: "Los leser husreglene, gjesteguiden og tidligere svar, og finner ikke på ting den ikke vet." },
      { title: "Du bestemmer nivået", text: "Forslag du godkjenner, eller automatisk svar på enkle spørsmål som wifi og innsjekk." },
      { title: "Spør om driften", text: "«Hvor mye tjente Løkka 3B i juli?» eller «Hvem vasker før helgen?» Los svarer fra dataene dine." },
      { title: "Personvern først", text: "Data behandles i EU, og gjesteopplysninger brukes aldri til å trene modeller." },
    ],
  },
  {
    slug: "dynamisk-prising",
    icon: "pricing",
    name: "Dynamisk prising",
    tagline: "Riktig pris hver natt, uten regneark.",
    summary:
      "Hver dag leter AI og teamet vårt etter konserter, festivaler, idrettsarrangementer, konferanser og ferier i hele Norden. Prisforslagene oppdateres etter det som skjer, innenfor reglene du setter.",
    photo: "lofotenCabin",
    group: "okonomi",
    highlights: [
      { title: "Arrangementer i hele Norden", text: "AI og teamet vårt går gjennom konserter, festivaler, kamper, messer og konferanser hver dag, så prisen går opp når byen fylles." },
      { title: "Nordiske sesonger", text: "Vinterferie, påske, fellesferie og jul vektes riktig for fjell, kyst og by." },
      { title: "Siste-liten og tidligbooking", text: "Senk prisen automatisk for ledige netter nær ankomst, eller belønn tidlige gjester." },
      { title: "Gulv og tak", text: "Sett minste- og høyestepris per enhet, så skjer det aldri noe du ikke vil." },
      { title: "Koble PriceLabs om du vil", text: "Bruker du allerede et eksternt prisverktøy? Det fungerer fint sammen med Fjordly." },
    ],
  },
  {
    slug: "direktebooking",
    icon: "direct",
    name: "Direktebooking",
    tagline: "Din egen bookingside. Lavt gebyr.",
    summary:
      "Få en pen nettside med booking og betaling på ditt eget domene, uten å betale provisjon til Airbnb eller Booking.com.",
    photo: "stiltHouse",
    group: "gjester",
    highlights: [
      { title: "Klar på minutter", text: "Bilder, tekster og priser hentes fra annonsene du allerede har." },
      { title: "Kort, Apple Pay og Google Pay", text: "Trygg betaling via Stripe, rett på bookingsiden." },
      { title: "Rabattkoder og gavekort", text: "Gi faste gjester en grunn til å booke direkte neste gang." },
      { title: "Bygg inn på egen side", text: "Har du allerede en nettside? Lim inn bookingmodulen der." },
    ],
  },
  {
    slug: "betaling",
    icon: "payments",
    name: "Betaling og oppgjør",
    tagline: "Kortbetaling, depositum og oppgjør, samlet.",
    summary:
      "Ta betalt, hold depositum og lag oppgjør til eiere automatisk. Alle beløp kobles til riktig booking.",
    photo: "workspace",
    group: "okonomi",
    highlights: [
      { title: "Kortbetaling via Stripe", text: "Gjestene betaler med kort, Apple Pay eller Google Pay. Pengene går rett til kontoen din." },
      { title: "Depositum og skadedekning", text: "Reserver et beløp ved ankomst og frigjør det automatisk etter utsjekk." },
      { title: "Tillegg i bookingen", text: "Selg sengetøy, sen utsjekk, vedsekk eller el-billading som tillegg." },
      { title: "Klar for regnskap", text: "Eksport til Fiken, Tripletex og andre regnskapssystem, med riktig MVA." },
    ],
  },
  {
    slug: "renhold-og-oppgaver",
    icon: "tasks",
    name: "Renhold og oppgaver",
    tagline: "Vaskehjelpen vet hva, hvor og når.",
    summary:
      "Oppgaver lages automatisk ved hver utsjekk. Renholdere får dem på mobilen, med sjekkliste og bilder.",
    photo: "bedroom",
    group: "drift",
    highlights: [
      { title: "Automatisk planlegging", text: "Utsjekk utløser vask, inspeksjon og påfyll av forbruksvarer." },
      { title: "Mobilapp for teamet", text: "Sjekklister, bilder før og etter, og varsel hvis noe er ødelagt." },
      { title: "Eksterne leverandører", text: "Gi vaskebyrået tilgang til kun sine oppgaver, uten å dele gjestedata." },
      { title: "Vedlikeholdslogg", text: "Hold styr på hva som er reparert, når, og hva det kostet." },
    ],
  },
  {
    slug: "rapporter",
    icon: "reports",
    name: "Rapporter og innsikt",
    tagline: "Belegg, inntekt og ADR, uten Excel.",
    summary:
      "Se hvordan hver enhet og hver kanal presterer, og få varsler når noe skiller seg ut.",
    photo: "harbourHouses",
    group: "okonomi",
    highlights: [
      { title: "Nøkkeltall i sanntid", text: "Belegg, snittpris (ADR), RevPAR og inntekt per kanal." },
      { title: "Sammenlign perioder", text: "Denne vinteren mot forrige, eller én enhet mot en annen." },
      { title: "Skattegrunnlag", text: "Årsoversikt som gjør utleieinntekten enklere å føre i skattemeldingen." },
      { title: "Eksport", text: "CSV og PDF når regnskapsføreren spør." },
    ],
  },
  {
    slug: "eierportal",
    icon: "owners",
    name: "Eierportal",
    tagline: "For deg som leier ut på vegne av andre.",
    summary:
      "Gi eierne innsyn i bookinger, inntekter og oppgjør, uten å gi bort nøklene til hele systemet.",
    photo: "redHouse",
    group: "okonomi",
    highlights: [
      { title: "Månedlige oppgjør", text: "Provisjon, kostnader og utbetaling regnes ut automatisk." },
      { title: "Eiere ser bare sitt", text: "Kalender, inntekter og anmeldelser for kun deres enheter." },
      { title: "Eierbookinger", text: "Eiere blokkerer egne uker selv, med regler du bestemmer." },
      { title: "Profesjonelt preg", text: "Din logo og dine farger i portalen." },
    ],
  },
  {
    slug: "gjesteguide",
    icon: "guide",
    name: "Digital gjesteguide",
    tagline: "Alt gjesten lurer på, før de rekker å spørre.",
    summary:
      "En mobilvennlig guide med veibeskrivelse, wifi, hvordan badstua fyres og hvor nærmeste butikk er.",
    photo: "fireplace",
    group: "gjester",
    highlights: [
      { title: "Vises til riktig tid", text: "Guiden låses opp når oppholdet nærmer seg, med kode og innsjekkinfo." },
      { title: "Lokale tips", text: "Turstier, skiløyper, restauranter og nærmeste ladestasjon." },
      { title: "Oversatt automatisk", text: "Guiden vises på gjestens språk." },
      { title: "Selg tillegg", text: "Sen utsjekk eller ved til peisen rett fra guiden." },
    ],
  },
  {
    slug: "smartlas",
    icon: "locks",
    name: "Smartlås og nøkkelfri innsjekk",
    tagline: "Unik kode til hver gjest. Ingen nøkkelboks.",
    summary:
      "Koble smartlåsen, så får hver gjest en egen kode som virker kun under oppholdet.",
    photo: "armchair",
    group: "drift",
    highlights: [
      { title: "Koder per booking", text: "Lages og sendes automatisk, og slettes etter utsjekk." },
      { title: "Egne koder til renhold", text: "Renholderen får tilgang bare når de har en oppgave." },
      { title: "Varsler", text: "Se når gjesten faktisk har kommet fram." },
      { title: "Populære låser", text: "Støtte for de vanligste smartlåsene i Norden (under utvikling)." },
    ],
  },
];

export const getFeature = (slug: string) => features.find((f) => f.slug === slug);
