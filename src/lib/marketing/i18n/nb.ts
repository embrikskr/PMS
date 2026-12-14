/**
 * Tekstene på markedssidene, norsk (bokmål). Dette er fasiten for formen:
 * sv.ts, da.ts, fi.ts og en.ts må ha de samme nøklene og like lange lister (TypeScript og testen sjekker det).
 * Funksjoner, løsninger, integrasjoner og hjelpetemaer hentes fra ../features, ../content og ../help,
 * så den norske teksten bare står ett sted. «{product}» byttes med produktnavnet (company.product).
 */
import { features, featureGroups } from "../features";
import { solutions, integrations, type Integration } from "../content";
import { helpTopics } from "../help";

export type FeatureDetail = { highlights: { title: string; text: string }[]; steps?: string[]; faq?: { q: string; a: string }[] };
export type SolutionDetail = { title: string; intro: string; pains: string[]; points: { title: string; text: string }[] };
type TD = { t: string; d: string };
type QA = { q: string; a: string };

export const nb = {
  meta: {
    siteTitle: "Fjordly – utleiesystem for korttidsutleie i Norden",
    /** Open Graph: språk og land. */
    ogLocale: "nb_NO",
  },
  notFound: {
    homeLabel: "Til forsiden",
    title: "Her var det bare tåke.",
    text: "Siden du leter etter finnes ikke, eller har flyttet. Prøv forsiden, eller spør oss.",
    home: "Til forsiden",
    contact: "Kontakt oss",
  },
  featureGroupText: {
    gjester: featureGroups.gjester.text,
    drift: featureGroups.drift.text,
    okonomi: featureGroups.okonomi.text,
  } as Record<keyof typeof featureGroups, string>,
  features: Object.fromEntries(features.map((f) => [f.slug, { highlights: f.highlights, steps: f.steps, faq: f.faq }])) as Record<string, FeatureDetail>,
  solutions: Object.fromEntries(solutions.map((s) => [s.slug, { title: s.title, intro: s.intro, pains: s.pains, points: s.points }])) as Record<string, SolutionDetail>,
  integrations: {
    all: "Alle",
    categories: { Kanaler: "Kanaler", Betaling: "Betaling", Regnskap: "Regnskap", Drift: "Drift" } as Record<Integration["category"], string>,
    status: { Tilgjengelig: "Tilgjengelig", "Kommer snart": "Kommer snart" } as Record<NonNullable<Integration["status"]>, string>,
    /** Navn som ikke er merkenavn. */
    names: { Smartlås: "Smartlås" } as Record<string, string>,
    text: Object.fromEntries(integrations.map((i) => [i.name, i.text])) as Record<string, string>,
    searchLabel: "Søk etter integrasjon",
    searchPlaceholder: "Søk …",
    empty: "Ingen treff. Savner du en integrasjon? Si fra til oss på kontaktsiden.",
  },
  helpTopics: Object.fromEntries(helpTopics.map((t) => [t.slug, { title: t.title, text: t.text }])) as Record<string, { title: string; text: string }>,
  pages: {
    features: {
      metaTitle: "Funksjoner",
      metaDescription: "Kanalstyring, innboks, AI-forslag, dynamisk prising, kortbetaling, renhold og eieroppgjør i ett utleiesystem.",
      eyebrow: "Plattformen",
      title: "Alt henger sammen.",
      text: "En booking blir til en velkomstmelding, en vaskeoppgave og en linje i oppgjøret, helt av seg selv.",
      readMore: "Les mer",
    },
    feature: {
      back: "← Alle funksjoner",
      demoCta: "Se det i en demo",
      getEyebrow: "Dette får du",
      getTitle: "{name} i korte trekk.",
      howEyebrow: "Slik fungerer det",
      howTitle: "Fra oppsett til daglig bruk.",
      /** {name} settes inn med små bokstaver. */
      faqTitle: "Spørsmål om {name}",
      worksWith: "Fungerer godt sammen med",
    },
    ai: {
      metaTitle: "Los – AI for utleiere",
      metaDescription: "Los foreslår svar til gjester, priser og annonsetekster, og holder oversikt over driften. Du godkjenner, eller lar Los svare selv på enkle spørsmål.",
      eyebrow: "Los AI",
      title: "Los skriver svarene. Du bestemmer hva som sendes.",
      lead: "Los er assistenten i Fjordly. Den leser husreglene og gjesteguiden din, svarer på det den vet, og spør deg om resten. Den hjelper også med priser og annonsetekster. Du velger om den bare skal foreslå, eller svare selv på enkle spørsmål.",
      seeDemo: "Se demo",
      skillsEyebrow: "Hva Los kan",
      skillsTitle: "Det Los hjelper med i dag",
      skills: [
        { t: "Gjestesvar", d: "Svar med fakta fra dine egne guider, på gjestens språk." },
        { t: "Prisforslag", d: "Forslag per natt basert på sesong, helligdager og belegg, innenfor minste- og høyestepris." },
        { t: "Annonsetekster", d: "Skriv én beskrivelse, få versjoner tilpasset Airbnb, Booking.com og egen side." },
        { t: "Driftsoversikt", d: "Spør i vanlig språk: «Hva tjente vi i juli?» eller «Hvem vasker fredag?»" },
        { t: "Oversettelse", d: "Meldinger oversettes til og fra gjestens språk." },
        { t: "Anmeldelser", d: "Forslag til svar på anmeldelser, og oppsummering av hva gjestene liker og ikke liker." },
      ] as TD[],
      controlEyebrow: "Du har kontrollen",
      controlTitle: "Velg hvor mye Los skal gjøre selv.",
      controlText: "Los har to nivåer. Start med Forslag, og gå til Halvautomatisk når du ser at svarene sitter.",
      levels: [
        { name: "Forslag", text: "Los skriver utkast og spør alltid før noe sendes. Du leser, justerer og sender.", tag: "Standard" },
        { name: "Halvautomatisk", text: "Enkle spørsmål om wifi, parkering og innsjekk besvares selv. Resten venter på deg.", tag: "Valgfritt" },
      ],
      safeEyebrow: "Trygg bruk av AI",
      safeTitle: "Los holder seg til fakta.",
      safe: [
        { t: "Svarer bare fra dine fakta", d: "Los bruker gjesteguiden, husreglene og samtalen med gjesten. Finnes ikke svaret, spør den deg." },
        { t: "Ikke til trening", d: "Los kjører på Claude fra Anthropic. Gjesteopplysninger brukes ikke til å trene AI-modeller." },
        { t: "Du kan alltid ta over", d: "Svar fra Los er merket i innboksen, og du kan når som helst svare selv." },
      ] as TD[],
      faqTitle: "Spørsmål om Los",
      faq: [
        { q: "Koster Los ekstra?", a: "Nei. Start har nivået Forslag. Proff og Byrå har også Halvautomatisk." },
        { q: "Hvilken AI-modell bruker dere?", a: "Los bruker Claude fra Anthropic. Anthropic står på listen over underleverandører." },
        { q: "Kan Los sende meldinger på Airbnb?", a: "Ja, når kanalen er koblet til og støtter meldinger begge veier. Ellers kan du bruke Los til å skrive utkast du selv limer inn hos kanalen." },
        { q: "Hva hvis Los svarer feil?", a: "På Forslag sendes ingenting før du har godkjent det, og du kan rette utkastet først. På Halvautomatisk svarer Los bare selv på enkle spørsmål, og usikre svar går alltid til deg først. Oppdater gjesteguiden hvis Los mangler fakta." },
      ] as QA[],
      ctaTitle: "Se hva Los foreslår til dine gjester.",
    },
    demo: {
      metaTitle: "Bestill demo eller be om tilbud",
      metaDescription: "Se {product} i en demo, eller be om tilbud for flere enheter.",
      demo: {
        eyebrow: "Demo",
        title: "Se systemet på 30 minutter.",
        text: "Vi viser {product} med eksempler som ligner dine egne enheter. Spør om det du lurer på.",
        points: ["Gjennomgang av kalender, innboks og Los", "Plan for å flytte fra dagens system", "Pris for dine enheter"],
        submit: "Book demo",
        success: "Vi har fått forespørselen og tar kontakt for å avtale tid.",
      },
      quote: {
        /** {plan} er Proff eller Byrå. */
        eyebrow: "Tilbud på {plan}",
        title: "Be om tilbud.",
        text: "Fortell oss hvor mange enheter dere har og hva dere trenger, så sender vi et tilbud på e-post.",
        points: ["Pris ut fra antall enheter og hva dere trenger", "Gebyr på direktebooking: 0,5 % på Proff, 0 % på Byrå", "Kortgebyr kommer i tillegg"],
        submit: "Be om tilbud",
        success: "Vi har fått forespørselen og sender deg et tilbud på e-post.",
      },
      fields: { navn: "Navn", epost: "E-post", telefon: "Telefon", land: "Land", enheter: "Antall enheter", system: "Hva bruker du i dag?", melding: "Noe vi bør vite?" },
      countries: ["Norge", "Sverige", "Danmark", "Finland", "Island", "Annet"],
      systems: ["Ingenting / regneark", "Bare Airbnb/Booking.com", "Et annet utleiesystem", "Vet ikke"],
    },
    contact: {
      metaTitle: "Kontakt oss",
      metaDescription: "Spørsmål om {product}? Skriv til oss.",
      eyebrow: "Kontakt",
      title: "Snakk med oss.",
      text: "Send oss en melding, så svarer vi på e-post så snart vi kan.",
      email: "E-post",
      helpCenter: "Hjelpesenter",
      helpCenterText: "Svar på de vanligste spørsmålene",
      address: "Adresse",
      submit: "Send melding",
      success: "Vi har fått meldingen din og svarer så snart vi kan.",
      fields: { navn: "Navn", epost: "E-post", emne: "Hva gjelder det?", melding: "Melding" },
      topics: ["Spørsmål om produktet", "Support", "Salg og byrå", "Integrasjoner", "Jobb", "Presse", "Annet"],
    },
    integrations: {
      metaTitle: "Integrasjoner",
      metaDescription: "Kalendersynk med Airbnb, Booking.com og Vrbo, kortbetaling med Stripe og eksport som CSV-fil til Fiken og Tripletex.",
      eyebrow: "Integrasjoner",
      title: "Koble til det du allerede bruker.",
      text: "Kanaler, betaling og regnskap. Her ser du hva som virker i dag, og hva som kommer.",
    },
    security: {
      metaTitle: "Sikkerhet og personvern",
      metaDescription: "Slik behandler {product} dine og gjestenes data: tilgangsstyring, kryptert trafikk, databehandleravtale og underleverandører.",
      eyebrow: "Sikkerhet",
      title: "Slik tar vi vare på dataene dine.",
      text: "Du har ansvaret for gjestenes personopplysninger. Her står det hva vi gjør for å passe på dem.",
      items: [
        { t: "Kryptert trafikk", d: "All trafikk mellom deg, gjestene og tjenesten går over HTTPS (TLS)." },
        { t: "Innlogging", d: "Logg inn med e-post og passord, eller med Google." },
        { t: "Roller og tilgang", d: "Du velger hva hver bruker får se. Renholdere ser oppgavene sine, ikke økonomien." },
        { t: "GDPR", d: "Vi er databehandler for gjestedataene dine, og avtalen ligger åpent ute." },
        { t: "Underleverandører", d: "Vi lister hvem som behandler data for oss, hva de gjør og hvor." },
        { t: "AI", d: "Los bruker Claude fra Anthropic. Gjesteopplysninger brukes ikke til å trene modeller." },
      ] as TD[],
      /** Setningen med tre lenker: tekst, lenke, tekst, lenke, tekst, lenke, tekst. */
      readMore: ["Les mer i ", "personvernerklæringen", ", ", "databehandleravtalen", " og ", "listen over underleverandører", "."],
    },
    about: {
      metaTitle: "Om oss",
      metaDescription: "{product} er et utleiesystem for korttidsutleie i Norden.",
      eyebrow: "Om oss",
      title: "Et utleiesystem laget for Norden.",
      text: "{product} er et system for deg som leier ut leiligheter, feriehus og hytter på korttid. Vi er et lite, norsk selskap i en tidlig fase.",
      whyEyebrow: "Hvorfor",
      whyTitle: "Store systemer, laget for andre markeder.",
      why: [
        "De største utleiesystemene er laget for store byråer i andre markeder. De kan mye, men er ofte dyre, kompliserte og lite tilpasset hvordan vi leier ut i Norden.",
        "Her leier vi ut hytter med vedovn og badstue, leiligheter i byen i fellesferien og rorbuer til turister som kommer for nordlyset. Vi har egne ferieuker, lokale avgifter og regnskapssystem som Fiken og Tripletex.",
        "Det er dette vi bygger for. Produktet er nytt, og vi sier fra om hva som er klart og hva som kommer.",
      ],
      valuesEyebrow: "Verdier",
      valuesTitle: "Det vi står for.",
      values: [
        { t: "Enkelt først", d: "Hvis en funksjon trenger en manual, har vi ikke gjort jobben vår." },
        { t: "Ærlig og trygt", d: "Ingen skjulte gebyrer. Klar tale om hva som finnes, og om hva AI gjør." },
        { t: "Nordisk", d: "Laget i Norge, for utleiere i Norden." },
      ] as TD[],
      contact: "Kontakt oss",
      creditTitle: "Bildekreditt",
      creditLead: "Foto fra Unsplash:",
      creditEnd: "Merkelogoer fra Simple Icons (CC0). Varemerker tilhører sine respektive eiere.",
    },
    switch: {
      metaTitle: "Bytt til Fjordly",
      metaDescription: "Flytt fra et annet utleiesystem eller fra regneark. Vi hjelper deg med flyttingen.",
      eyebrow: "Bytt til Fjordly",
      title: "Vi hjelper deg med å flytte.",
      text: "Kommer du fra et annet utleiesystem, rene kanalkalendere eller et regneark? Vi hjelper deg med å legge inn enhetene og hente fremtidige bookinger fra kanalene.",
      cta: "Planlegg flyttingen",
      howEyebrow: "Slik gjør vi det",
      howTitle: "Fire steg.",
      step: "Steg",
      steps: [
        { t: "Vi henter dataene", d: "Bookinger fra kanalene, og eksport fra det gamle systemet der det finnes." },
        { t: "Vi setter opp sammen", d: "Enheter, priser, meldingsmaler og gjesteguide." },
        { t: "Parallellkjøring", d: "La det gamle systemet gå ved siden av til du er trygg." },
        { t: "Opplæring", d: "Gjennomgang med deg og teamet ditt." },
      ] as TD[],
      faqTitle: "Spørsmål om bytte",
      faq: [
        { q: "Koster flyttingen noe?", a: "Nei. Hjelp med flyttingen er med i alle planer: Start, Proff og Byrå." },
        { q: "Mister jeg anmeldelser eller annonser?", a: "Nei. Annonsene dine på Airbnb, Booking.com og Vrbo blir liggende. Vi kobler oss bare på dem." },
        { q: "Hva med bookinger som allerede er gjort?", a: "Fremtidige bookinger hentes inn fra kanalene. Mangler gjestenavn eller beløp på noen av dem, kan du legge det inn selv." },
      ] as QA[],
      ctaTitle: "Klar for å bytte?",
      ctaText: "Fortell oss hva du bruker i dag, så lager vi en plan.",
    },
    solution: {
      talk: "Snakk med oss",
      recognise: "Kjenner du deg igjen?",
      withProduct: "Med Fjordly",
      mostUsedEyebrow: "Mest brukt",
      /** {name} settes inn med små bokstaver. */
      mostUsedTitle: "Funksjonene {name} bruker mest.",
      others: "Andre løsninger",
    },
    partners: {
      metaTitle: "Partnere",
      metaDescription: "Samarbeid med {product}: renhold, regnskap, byråer og teknologi.",
      eyebrow: "Partnere",
      title: "Sammen gjør vi utleie enklere.",
      text: "Vi vil gjerne snakke med dere som hjelper utleiere hver dag. Vi har ikke et ferdig partnerprogram ennå, så fortell oss hva dere ser for dere.",
      items: [
        { t: "Renholdsbyråer", d: "Renholdere får oppgavene på mobilen via en lenke, med sjekkliste og tidspunkt." },
        { t: "Regnskapsførere", d: "Kundene kan eksportere bilag som CSV-fil til Fiken og Tripletex." },
        { t: "Eiendomsmeglere og byråer", d: "Kjenner dere utleiere som trenger et system? Ta kontakt, så finner vi en ordning." },
        { t: "Teknologipartnere", d: "Har dere et produkt som passer sammen med vårt? Vi hører gjerne fra dere." },
      ] as TD[],
      formEyebrow: "Samarbeid",
      formTitle: "Fortell oss om deg.",
      submit: "Send",
      success: "Vi har fått henvendelsen og tar kontakt for en prat.",
      fields: { firma: "Firma", navn: "Kontaktperson", epost: "E-post", type: "Type partner", melding: "Hvordan vil du samarbeide?" },
      types: ["Renhold", "Regnskap", "Megler / byrå", "Teknologi", "Annet"],
    },
    careers: {
      metaTitle: "Karriere",
      metaDescription: "Jobb i {product}.",
      eyebrow: "Karriere",
      title: "Vil du jobbe med oss?",
      text: "Vi er et lite selskap som lager utleiesystem for Norden.",
      openEyebrow: "Ledige stillinger",
      openTitle: "Ingen ledige stillinger nå.",
      body: "Vi har ingen utlyste stillinger akkurat nå. Tror du at du kan bidra likevel, hører vi gjerne fra deg.",
      contact: "Ta kontakt",
    },
    help: {
      metaTitle: "Hjelpesenter",
      metaDescription: "Svar på spørsmål om Fjordly: kom i gang, kanaler, Los, betaling og mer.",
      eyebrow: "Hjelpesenter",
      title: "Hva lurer du på?",
      searchLabel: "Søk i hjelpesenteret",
      searchPlaceholder: "Søk, f.eks. «koble Airbnb»",
      noHits: "Ingen treff på «{q}»",
      hits: "{n} treff på «{q}»",
      tryAgain: "Prøv et annet ord, eller skriv til oss, så hjelper vi deg.",
      /** Vises bare på andre språk enn norsk: artiklene er på norsk. */
      articlesNote: "",
      notFoundTitle: "Fant du ikke svaret?",
      notFoundText: "Skriv til oss, så hjelper vi deg.",
      contactSupport: "Kontakt support",
    },
  },
};

export type MarketingText = typeof nb;
