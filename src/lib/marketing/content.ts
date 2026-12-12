import type { PhotoKey } from "./images";
import type { BrandIconKey } from "@/components/marketing/brand-icons";

/* ---------- Løsninger ---------- */

export type Solution = {
  slug: string;
  name: string;
  short: string;
  title: string;
  intro: string;
  photo: PhotoKey;
  pains: string[];
  points: { title: string; text: string }[];
  features: string[];
};

export const solutions: Solution[] = [
  {
    slug: "hytteutleie",
    name: "Hytteutleie",
    short: "For deg som leier ut én eller flere hytter på fjellet eller ved sjøen.",
    title: "Hytteutleie uten helgearbeid",
    intro:
      "Hytta skal være et sted å slappe av, også for deg. Birchstay tar seg av meldinger, kalender og vask, så du slipper å svare på spørsmål om vedovnen en lørdag kveld.",
    photo: "snowCabin",
    pains: ["Dobbeltbookinger i vinterferien", "Gjester som spør om det samme hver uke", "Vaskeplan på lapper og SMS"],
    points: [
      { title: "Hytte-spesifikke tillegg", text: "Sengetøy, vedsekk, sen utsjekk og vaskeleie som tillegg i bookingen." },
      { title: "Sesongpriser som passer fjellet", text: "Vinterferie, påske og høstferie vektes for hver region." },
      { title: "Gjesteguide for hytteliv", text: "Hvordan badstua fyres, hvor vannet stenges og hvilke løyper som er kjørt." },
    ],
    features: ["kanalstyring", "gjesteguide", "renhold-og-oppgaver", "dynamisk-prising"],
  },
  {
    slug: "leiligheter",
    name: "Byleiligheter",
    short: "For korttidsutleie av leiligheter i Oslo, Bergen, Stockholm og København.",
    title: "Byleiligheter med hotellfølelse",
    intro:
      "Gjester i byen forventer selvbetjent innsjekk, raske svar og et skinnende rent bad. Birchstay gjør det mulig uten at du må være tilgjengelig hele døgnet.",
    photo: "copenhagen",
    pains: ["Mange korte opphold og mye vask", "Spørsmål midt på natta", "Regler for utleiedager i byen"],
    points: [
      { title: "Nøkkelfri innsjekk", text: "Unik kode per gjest, sendt automatisk." },
      { title: "Los svarer om natta", text: "Wifi-passord, parkering og innsjekk besvares på sekunder." },
      { title: "Teller utleiedager", text: "Hold oversikt over antall netter per år per enhet." },
    ],
    features: ["innboks", "ai", "smartlas", "rapporter"],
  },
  {
    slug: "utleiebyraer",
    name: "Utleiebyråer",
    short: "For deg som drifter utleie for andre eiere, fra 10 til flere hundre enheter.",
    title: "Skalér byrået uten å ansette like mye",
    intro:
      "Når porteføljen vokser, er det oppgjør, eierkommunikasjon og koordinering av renhold som tar tiden. Birchstay er bygget for team med flere roller og mange eiere.",
    photo: "team",
    pains: ["Månedlige eieroppgjør i regneark", "Mange ansatte med ulike behov", "Eiere som vil ha innsyn"],
    points: [
      { title: "Roller og tilgang", text: "Gjestekontakt, renhold, regnskap og eiere ser bare det de trenger." },
      { title: "Automatiske eieroppgjør", text: "Provisjon og kostnader trekkes, rapport sendes." },
      { title: "API og integrasjoner", text: "Koble Birchstay til egne verktøy via et åpent API." },
    ],
    features: ["eierportal", "betaling", "renhold-og-oppgaver", "rapporter"],
  },
  {
    slug: "nye-utleiere",
    name: "Nye utleiere",
    short: "For deg som skal leie ut for første gang og vil gjøre det riktig fra start.",
    title: "Kom i gang med utleie, trygt",
    intro:
      "Du trenger ikke kunne alt om kanaler, priser og skatt fra dag én. Birchstay guider deg gjennom oppsettet, og Los forklarer underveis.",
    photo: "hostLaptop",
    pains: ["Usikker på hva du skal ta i pris", "Vet ikke hvilke regler som gjelder", "Redd for å gjøre feil med gjestene"],
    points: [
      { title: "Oppsett med hjelp", text: "En steg-for-steg-veiviser, og en ekte person på chat hvis du står fast." },
      { title: "Prisforslag fra dag én", text: "Se hva lignende enheter i området tar." },
      { title: "Maler som funker", text: "Husregler, velkomstmeldinger og gjesteguide klare til bruk." },
    ],
    features: ["kanalstyring", "dynamisk-prising", "innboks", "gjesteguide"],
  },
];

export const getSolution = (slug: string) => solutions.find((s) => s.slug === slug);

/* ---------- Integrasjoner ---------- */

export type Integration = {
  name: string;
  category: "Kanaler" | "Betaling" | "Kommunikasjon" | "Regnskap" | "Automatisering" | "Drift";
  text: string;
  icon?: BrandIconKey;
  /** Brukes når vi ikke har et ikon: farge på ordmerket. */
  color?: string;
  status?: "Tilgjengelig" | "Kommer snart";
};

export const integrations: Integration[] = [
  { name: "Airbnb", category: "Kanaler", icon: "airbnb", text: "Bookinger, kalender og meldinger.", status: "Tilgjengelig" },
  { name: "Booking.com", category: "Kanaler", icon: "booking", text: "Priser, tilgjengelighet og reservasjoner.", status: "Tilgjengelig" },
  { name: "Vrbo", category: "Kanaler", color: "#245ABC", text: "Feriehus-gjester fra hele verden.", status: "Tilgjengelig" },
  { name: "Expedia", category: "Kanaler", icon: "expedia", text: "Nå reisende via Expedia-gruppen.", status: "Kommer snart" },
  { name: "Google Vacation Rentals", category: "Kanaler", icon: "google", text: "Vis enhetene dine i Google-søk.", status: "Kommer snart" },
  { name: "Tripadvisor", category: "Kanaler", icon: "tripadvisor", text: "Synkroniser kalender og anmeldelser.", status: "Kommer snart" },
  { name: "Hotels.com", category: "Kanaler", icon: "hotels", text: "Del av Expedia-tilkoblingen.", status: "Kommer snart" },
  { name: "Vipps MobilePay", category: "Betaling", color: "#FF5B24", text: "Betaling med mobil i Norge, Danmark og Finland.", status: "Tilgjengelig" },
  { name: "Swish", category: "Betaling", color: "#1E8A3C", text: "Svenske gjester betaler med Swish.", status: "Kommer snart" },
  { name: "Stripe", category: "Betaling", icon: "stripe", text: "Kortbetaling, depositum og utbetalinger.", status: "Tilgjengelig" },
  { name: "Klarna", category: "Betaling", icon: "klarna", text: "Del opp betalingen for lengre opphold.", status: "Kommer snart" },
  { name: "WhatsApp", category: "Kommunikasjon", icon: "whatsapp", text: "Meldinger med gjester i felles innboks.", status: "Kommer snart" },
  { name: "Gmail", category: "Kommunikasjon", icon: "gmail", text: "E-post fra gjester rett i innboksen.", status: "Tilgjengelig" },
  { name: "Google Kalender", category: "Kommunikasjon", icon: "googlecalendar", text: "Se bookinger og oppgaver i kalenderen din.", status: "Tilgjengelig" },
  { name: "Fiken", category: "Regnskap", color: "#2F6F5E", text: "Bilag og salg rett inn i Fiken.", status: "Kommer snart" },
  { name: "Tripletex", category: "Regnskap", color: "#0060AF", text: "Eksport av inntekter og oppgjør.", status: "Kommer snart" },
  { name: "Xero", category: "Regnskap", icon: "xero", text: "For deg med selskap utenfor Norge.", status: "Kommer snart" },
  { name: "Zapier", category: "Automatisering", icon: "zapier", text: "Koble Birchstay til tusenvis av apper.", status: "Kommer snart" },
  { name: "Make", category: "Automatisering", icon: "make", text: "Visuelle automatiseringer.", status: "Kommer snart" },
  { name: "n8n", category: "Automatisering", icon: "n8n", text: "Selvhostede arbeidsflyter.", status: "Kommer snart" },
  { name: "HubSpot", category: "Automatisering", icon: "hubspot", text: "Gjester og eiere som kontakter i CRM.", status: "Kommer snart" },
  { name: "Mailchimp", category: "Automatisering", icon: "mailchimp", text: "Nyhetsbrev til tidligere gjester (med samtykke).", status: "Kommer snart" },
  { name: "Yale", category: "Drift", icon: "yale", text: "Smartlåskoder per booking.", status: "Kommer snart" },
  { name: "PriceLabs", category: "Drift", color: "#3C3CE0", text: "Ekstern dynamisk prising.", status: "Kommer snart" },
];

/* ---------- Blogg ---------- */

export type Post = {
  slug: string;
  title: string;
  excerpt: string;
  category: "Guide" | "Produkt" | "Bransje" | "Skatt og regler";
  date: string;
  readMinutes: number;
  author: string;
  photo: PhotoKey;
  body: { h?: string; p: string }[];
};

export const posts: Post[] = [
  {
    slug: "slik-unngar-du-dobbeltbookinger",
    title: "Slik unngår du dobbeltbookinger når du leier ut på flere kanaler",
    excerpt: "iCal, API eller manuelt? Vi forklarer forskjellene og hva som faktisk hindrer at to gjester står på trappa samtidig.",
    category: "Guide",
    date: "2026-12-02",
    readMinutes: 6,
    author: "Birchstay-teamet",
    photo: "fjordCabins",
    body: [
      { p: "Å legge ut hytta på både Airbnb og Booking.com er den raskeste veien til høyere belegg. Det er også den raskeste veien til en dobbeltbooking, hvis kalenderne ikke snakker sammen." },
      { h: "Hvorfor skjer det?", p: "De fleste kanaler deler kalender via iCal, en enkel fil som hentes med jevne mellomrom. Kanalene bestemmer selv hvor ofte de henter, og det kan gå fra noen minutter til flere timer. Kommer to bookinger inn i det vinduet, har du et problem." },
      { h: "iCal er en god start", p: "For én eller to enheter med moderat etterspørsel fungerer iCal fint. Det er gratis, krever ingen godkjenning, og kan settes opp på fem minutter. Sørg for at alle kanaler importerer fra ett sentralt system, ikke fra hverandre." },
      { h: "API-tilkobling er tryggest", p: "Med en direkte tilkobling sendes endringer i løpet av sekunder, og du kan i tillegg styre priser og minimumsnetter fra ett sted. Birchstay starter deg på iCal og flytter deg til API når du er klar, uten at du trenger å sette opp noe på nytt." },
      { h: "Tre raske tips", p: "Bruk én hovedkalender. Legg inn buffer for vask mellom opphold. Og sjekk at gamle kalenderlenker du ikke bruker lenger er fjernet fra kanalene." },
    ],
  },
  {
    slug: "skatt-pa-utleie-av-hytte",
    title: "Skatt på utleie av hytte og leilighet: det viktigste for 2027",
    excerpt: "En enkel oversikt over hva som gjelder for utleie av fritidsbolig og egen bolig, og hvilke tall du bør ha klare.",
    category: "Skatt og regler",
    date: "2026-11-24",
    readMinutes: 8,
    author: "Birchstay-teamet",
    photo: "redHouse",
    body: [
      { p: "Reglene for skatt på utleie avhenger av hva slags bolig du leier ut, hvor mye og hvor lenge. Denne artikkelen er en generell oversikt, ikke skatterådgivning. Sjekk alltid oppdaterte regler hos Skatteetaten." },
      { h: "Fritidsbolig", p: "For utleie av fritidsbolig finnes det et skattefritt beløp per år, og en sjablongregel for den delen som overstiger det. Har du utgifter som er større, kan det lønne seg å føre faktiske inntekter og kostnader." },
      { h: "Korttidsutleie av egen bolig", p: "Leier du ut deler av eller hele boligen du bor i, gjelder egne regler for korttidsutleie. Hvor mye som er skattepliktig, avhenger av hvor mye du leier ut i løpet av året." },
      { h: "Hva du bør ha oversikt over", p: "Samlet leieinntekt per bolig, antall utleide dager, gebyrer til kanalene og kostnader til renhold og vedlikehold. Rapportene i Birchstay samler dette for deg, klart til skattemeldingen." },
    ],
  },
  {
    slug: "ai-i-gjestekommunikasjon",
    title: "AI i gjestekommunikasjon: hva fungerer, og hva bør du passe på?",
    excerpt: "Vi har latt Los svare på tusenvis av testmeldinger. Her er hva vi lærte om tone, fakta og når et menneske bør ta over.",
    category: "Produkt",
    date: "2026-11-12",
    readMinutes: 5,
    author: "Birchstay-teamet",
    photo: "auroraCabin",
    body: [
      { p: "De fleste spørsmål fra gjester handler om de samme tingene: innsjekk, wifi, parkering og hvordan noe fungerer. Det er perfekte oppgaver for en AI, så lenge den har riktige fakta." },
      { h: "Fakta først", p: "Los svarer bare med det som står i gjesteguiden, husreglene og tidligere svar. Finnes ikke svaret der, sier Los fra til deg i stedet for å gjette." },
      { h: "Tone som passer deg", p: "Du kan gi Los noen eksempler på hvordan du skriver. Den lærer om du er formell, hyggelig og kort, eller litt mer pratsom." },
      { h: "Når et menneske bør ta over", p: "Klager, refusjoner og alt som handler om sikkerhet sendes alltid til deg. Du kan også velge at Los aldri sender noe uten at du har godkjent det." },
    ],
  },
  {
    slug: "fra-airbnb-til-direktebooking",
    title: "Fra Airbnb til direktebooking: slik bygger du faste gjester",
    excerpt: "Plattformene er gode til å finne nye gjester. Her er hvordan du får dem til å booke direkte neste gang, innenfor reglene.",
    category: "Bransje",
    date: "2026-10-30",
    readMinutes: 7,
    author: "Birchstay-teamet",
    photo: "stiltHouse",
    body: [
      { p: "En gjest som har vært hos deg før, og likte det, er den beste gjesten du kan få. Problemet er at de ofte booker via samme plattform igjen, og du betaler provisjon på nytt." },
      { h: "En god egen nettside", p: "Gjestene må kunne finne deg. En enkel side med gode bilder, ledige datoer og trygg betaling med Vipps eller kort er nok." },
      { h: "Gi en grunn til å komme tilbake", p: "Rabattkoder for tidligere gjester, tidlig tilgang til populære uker eller et gavekort er effektive, og koster mindre enn provisjonen." },
      { h: "Respekter plattformenes regler", p: "Ikke send lenker til egen side i meldinger på Airbnb. Bygg heller relasjonen gjennom en god opplevelse og en gjesteguide med din egen merkevare." },
    ],
  },
];

export const getPost = (slug: string) => posts.find((p) => p.slug === slug);

/* ---------- Hjelpesenter ---------- */

export const helpTopics = [
  { title: "Kom i gang", text: "Opprett konto, legg inn første enhet og koble kanaler.", articles: ["Opprett konto og første enhet", "Koble Airbnb med iCal", "Inviter teamet ditt"] },
  { title: "Kanaler og kalender", text: "Synkronisering, blokkeringer og minimumsnetter.", articles: ["Hvor ofte synkroniseres iCal?", "Bytt fra iCal til API", "Blokker datoer for eier"] },
  { title: "Los og meldinger", text: "Automatiske meldinger og AI-svar.", articles: ["Velg hvor mye Los skal gjøre selv", "Lag en velkomstmelding", "Oversettelse av meldinger"] },
  { title: "Betaling", text: "Vipps, kort, depositum og utbetalinger.", articles: ["Aktiver Vipps MobilePay", "Depositum ved ankomst", "Når kommer utbetalingen?"] },
  { title: "Renhold og drift", text: "Oppgaver, sjekklister og smartlåser.", articles: ["Automatisk vask etter utsjekk", "Gi vaskebyrået tilgang", "Lag en sjekkliste"] },
  { title: "Konto og personvern", text: "Abonnement, faktura og GDPR.", articles: ["Endre abonnement", "Last ned faktura", "Slett gjestedata"] },
];

/* ---------- Felles FAQ ---------- */

export const faqs = [
  { q: "Hvor lang tid tar det å komme i gang?", a: "De fleste er i gang samme dag. Med iCal kobler du kanalene på noen minutter, og vi hjelper deg med å flytte over eksisterende bookinger." },
  { q: "Må jeg binde meg?", a: "Nei. Du betaler månedlig og kan si opp når du vil. Velger du årlig betaling, får du to måneder gratis." },
  { q: "Hvor lagres dataene?", a: "Alle data lagres i EU. Vi følger GDPR, og gjesteopplysninger brukes aldri til å trene AI-modeller." },
  { q: "Fungerer det for bare én hytte?", a: "Ja. Birchstay passer for alt fra én hytte til flere hundre enheter, og med 1–3 enheter ser du prisen rett på prissiden." },
  { q: "Hvilke språk støttes?", a: "Birchstay er på norsk, svensk, dansk, finsk og engelsk. Los kan kommunisere med gjester på over 30 språk." },
  { q: "Kan jeg bytte fra et annet system?", a: "Ja. Vi importerer enheter, fremtidige bookinger og gjester, og hjelper deg gratis med flyttingen." },
];
