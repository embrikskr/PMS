import type { Locale } from "@/i18n/config";

/** Tekster til visningene i forhåndsvisningen på forsiden (ProductMock) som ikke ligger i messages/<språk>.ts. */
export interface MockText {
  date: string;
  hello: string;
  todayNums: string;
  summary: string;
  statIn: string;
  statOut: string;
  statStay: string;
  attention: string;
  att: { t: string; d: string; a: string }[];
  ops: string;
  all: string;
  unread: string;
  urgent: string;
  priceTitle: string;
  pOcc: string;
  pFree: string;
  pGaps: string;
  pGridTitle: string;
  pHint: string;
  useAll: string;
  unit: string;
  tasksTitle: string;
  tOpen: string;
  tUnassigned: string;
  tTight: string;
  tHours: string;
  person: string;
  types: { clean: string; fix: string; inspect: string; refill: string };
  from: string;
  tasksWord: string;
  repTitle: string;
  perUnit: string;
  cols: { bookings: string; nights: string; occ: string; adr: string; income: string; total: string };
  download: string;
}

export const mockText: Record<Locale, MockText> = {
  nb: {
    date: "torsdag 18. februar",
    hello: "God dag",
    todayNums: "Dagens tall",
    summary: "I dag: 2 innsjekker og 3 utsjekker. 5 uleste meldinger og 4 oppgaver. Belegg neste 30 dager: 71 %.",
    statIn: "Innsjekk i dag",
    statOut: "Utsjekk i dag",
    statStay: "Gjester inne",
    attention: "Trenger oppmerksomhet",
    att: [
      { t: "2 gjester venter på svar", d: "J. Weber, Canal Loft · S. Laurent, Beach House", a: "Svar" },
      { t: "Vask uten vasker i morgen", d: "Harbour Flat · utsjekk 11:00, ny innsjekk 15:00", a: "Tildel" },
      { t: "3 prisforslag for helgen", d: "Old Town 12, Canal Loft og City Studio 7", a: "Se forslag" },
    ],
    ops: "Dagens drift",
    all: "Alle",
    unread: "Ulest",
    urgent: "Haster",
    priceTitle: "Smart prising",
    pOcc: "Belegg neste 30 dager",
    pFree: "Ledige netter neste 30 dager",
    pGaps: "Korte hull neste 30 dager",
    pGridTitle: "Anbefalte priser de neste dagene",
    pHint: "Tallet er dagens pris. Fargede ruter er forslag fra Polaris AI. Klikk for å bruke et forslag.",
    useAll: "Bruk alle forslag",
    unit: "Eiendom",
    tasksTitle: "Oppgaver og renhold",
    tOpen: "Åpne oppgaver",
    tUnassigned: "Ikke tildelt",
    tTight: "Tette bytter denne uka",
    tHours: "Timer planlagt denne uka",
    person: "Person",
    types: { clean: "Vask", fix: "Vedlikehold", inspect: "Inspeksjon", refill: "Påfyll" },
    from: "fra",
    tasksWord: "oppgaver",
    repTitle: "Rapporter",
    perUnit: "Per eiendom",
    cols: { bookings: "Bookinger", nights: "Netter", occ: "Belegg", adr: "Snittpris", income: "Inntekt", total: "Totalt" },
    download: "Last ned CSV",
  },
  sv: {
    date: "torsdag 18 februari",
    hello: "God dag",
    todayNums: "Dagens siffror",
    summary: "I dag: 2 incheckningar och 3 utcheckningar. 5 olästa meddelanden och 4 uppgifter. Beläggning kommande 30 dagar: 71 %.",
    statIn: "Incheckning i dag",
    statOut: "Utcheckning i dag",
    statStay: "Gäster på plats",
    attention: "Behöver uppmärksamhet",
    att: [
      { t: "2 gäster väntar på svar", d: "J. Weber, Canal Loft · S. Laurent, Beach House", a: "Svara" },
      { t: "Städning utan städare i morgon", d: "Harbour Flat · utcheckning 11:00, ny incheckning 15:00", a: "Tilldela" },
      { t: "3 prisförslag för helgen", d: "Old Town 12, Canal Loft och City Studio 7", a: "Se förslag" },
    ],
    ops: "Dagens drift",
    all: "Alla",
    unread: "Olästa",
    urgent: "Brådskande",
    priceTitle: "Smart prissättning",
    pOcc: "Beläggning kommande 30 dagar",
    pFree: "Lediga nätter kommande 30 dagar",
    pGaps: "Korta luckor kommande 30 dagar",
    pGridTitle: "Rekommenderade priser de närmaste dagarna",
    pHint: "Siffran är dagens pris. Färgade rutor är förslag från Polaris AI. Klicka för att använda ett förslag.",
    useAll: "Använd alla förslag",
    unit: "Boende",
    tasksTitle: "Uppgifter och städning",
    tOpen: "Öppna uppgifter",
    tUnassigned: "Inte tilldelade",
    tTight: "Täta byten denna vecka",
    tHours: "Planerade timmar denna vecka",
    person: "Person",
    types: { clean: "Städning", fix: "Underhåll", inspect: "Inspektion", refill: "Påfyllning" },
    from: "från",
    tasksWord: "uppgifter",
    repTitle: "Rapporter",
    perUnit: "Per boende",
    cols: { bookings: "Bokningar", nights: "Nätter", occ: "Beläggning", adr: "Snittpris", income: "Intäkt", total: "Totalt" },
    download: "Ladda ner CSV",
  },
  da: {
    date: "torsdag 18. februar",
    hello: "Goddag",
    todayNums: "Dagens tal",
    summary: "I dag: 2 indtjekninger og 3 udtjekninger. 5 ulæste beskeder og 4 opgaver. Belægning de næste 30 dage: 71 %.",
    statIn: "Indtjekning i dag",
    statOut: "Udtjekning i dag",
    statStay: "Gæster på stedet",
    attention: "Kræver opmærksomhed",
    att: [
      { t: "2 gæster venter på svar", d: "J. Weber, Canal Loft · S. Laurent, Beach House", a: "Svar" },
      { t: "Rengøring uden rengøringshjælp i morgen", d: "Harbour Flat · udtjekning 11:00, ny indtjekning 15:00", a: "Tildel" },
      { t: "3 prisforslag til weekenden", d: "Old Town 12, Canal Loft og City Studio 7", a: "Se forslag" },
    ],
    ops: "Dagens drift",
    all: "Alle",
    unread: "Ulæste",
    urgent: "Haster",
    priceTitle: "Smart prissætning",
    pOcc: "Belægning de næste 30 dage",
    pFree: "Ledige nætter de næste 30 dage",
    pGaps: "Korte huller de næste 30 dage",
    pGridTitle: "Anbefalede priser de næste dage",
    pHint: "Tallet er dagens pris. Farvede felter er forslag fra Polaris AI. Klik for at bruge et forslag.",
    useAll: "Brug alle forslag",
    unit: "Bolig",
    tasksTitle: "Opgaver og rengøring",
    tOpen: "Åbne opgaver",
    tUnassigned: "Ikke tildelt",
    tTight: "Tætte skift denne uge",
    tHours: "Planlagte timer denne uge",
    person: "Person",
    types: { clean: "Rengøring", fix: "Vedligehold", inspect: "Inspektion", refill: "Påfyldning" },
    from: "fra",
    tasksWord: "opgaver",
    repTitle: "Rapporter",
    perUnit: "Pr. bolig",
    cols: { bookings: "Bookinger", nights: "Nætter", occ: "Belægning", adr: "Snitpris", income: "Indtægt", total: "I alt" },
    download: "Download CSV",
  },
  fi: {
    date: "torstai 18. helmikuuta",
    hello: "Hyvää päivää",
    todayNums: "Päivän luvut",
    summary: "Tänään: 2 saapumista ja 3 lähtöä. 5 lukematonta viestiä ja 4 tehtävää. Käyttöaste seuraavat 30 päivää: 71 %.",
    statIn: "Saapuu tänään",
    statOut: "Lähtee tänään",
    statStay: "Vieraita paikalla",
    attention: "Vaatii huomiota",
    att: [
      { t: "2 vierasta odottaa vastausta", d: "J. Weber, Canal Loft · S. Laurent, Beach House", a: "Vastaa" },
      { t: "Huomisella siivouksella ei ole tekijää", d: "Harbour Flat · lähtö 11:00, uusi saapuminen 15:00", a: "Määritä" },
      { t: "3 hintaehdotusta viikonlopulle", d: "Old Town 12, Canal Loft ja City Studio 7", a: "Katso" },
    ],
    ops: "Päivän työt",
    all: "Kaikki",
    unread: "Lukematta",
    urgent: "Kiireellinen",
    priceTitle: "Älykäs hinnoittelu",
    pOcc: "Käyttöaste seuraavat 30 päivää",
    pFree: "Vapaita öitä seuraavat 30 päivää",
    pGaps: "Lyhyitä välejä seuraavat 30 päivää",
    pGridTitle: "Suositellut hinnat lähipäiville",
    pHint: "Luku on nykyinen hinta. Värilliset ruudut ovat Polaris AI:n ehdotuksia. Ota ehdotus käyttöön klikkaamalla.",
    useAll: "Käytä kaikki ehdotukset",
    unit: "Kohde",
    tasksTitle: "Tehtävät ja siivous",
    tOpen: "Avoimet tehtävät",
    tUnassigned: "Ei määritetty",
    tTight: "Tiukat vaihdot tällä viikolla",
    tHours: "Suunnitellut tunnit tällä viikolla",
    person: "Henkilö",
    types: { clean: "Siivous", fix: "Huolto", inspect: "Tarkastus", refill: "Täydennys" },
    from: "klo",
    tasksWord: "tehtävää",
    repTitle: "Raportit",
    perUnit: "Kohteittain",
    cols: { bookings: "Varaukset", nights: "Yöt", occ: "Käyttöaste", adr: "Keskihinta", income: "Tulot", total: "Yhteensä" },
    download: "Lataa CSV",
  },
  en: {
    date: "Thursday 18 February",
    hello: "Good day",
    todayNums: "Today's numbers",
    summary: "Today: 2 check-ins and 3 check-outs. 5 unread messages and 4 tasks. Occupancy next 30 days: 71%.",
    statIn: "Check-ins today",
    statOut: "Check-outs today",
    statStay: "Guests staying",
    attention: "Needs attention",
    att: [
      { t: "2 guests are waiting for a reply", d: "J. Weber, Canal Loft · S. Laurent, Beach House", a: "Reply" },
      { t: "Cleaning without a cleaner tomorrow", d: "Harbour Flat · check-out 11:00, next check-in 15:00", a: "Assign" },
      { t: "3 price suggestions for the weekend", d: "Old Town 12, Canal Loft and City Studio 7", a: "See suggestions" },
    ],
    ops: "Today's operations",
    all: "All",
    unread: "Unread",
    urgent: "Urgent",
    priceTitle: "Smart pricing",
    pOcc: "Occupancy next 30 days",
    pFree: "Free nights next 30 days",
    pGaps: "Short gaps next 30 days",
    pGridTitle: "Recommended prices for the coming days",
    pHint: "The number is today's price. Coloured cells are suggestions from Polaris AI. Click to use a suggestion.",
    useAll: "Use all suggestions",
    unit: "Property",
    tasksTitle: "Tasks and cleaning",
    tOpen: "Open tasks",
    tUnassigned: "Unassigned",
    tTight: "Tight turnovers this week",
    tHours: "Hours planned this week",
    person: "Person",
    types: { clean: "Cleaning", fix: "Maintenance", inspect: "Inspection", refill: "Restock" },
    from: "from",
    tasksWord: "tasks",
    repTitle: "Reports",
    perUnit: "Per property",
    cols: { bookings: "Bookings", nights: "Nights", occ: "Occupancy", adr: "Avg. rate", income: "Revenue", total: "Total" },
    download: "Download CSV",
  },
};
