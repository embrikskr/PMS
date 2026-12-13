/**
 * Tekster for områdedata, prisregler og halvautomatisk på prissiden (/app/prising).
 * Svensk og dansk viser foreløpig norsk tekst, finsk viser engelsk (siden er merket «delvis oversatt»).
 */
import type { Locale } from "@/i18n/config";

const sign = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n)}`;

const nb = {
  why: "Forslagene bygger på eget belegg og bookingtakt, hull mellom bookinger, ukedag, helligdager og skoleferier, tid til ankomst, hotellbelegget i området (SSB) og arrangementer i nærheten. Vi har ikke priser fra andre utleiere i området.",
  channelsNote:
    "Prisene lagres i kalenderen og gjelder med en gang på din egen bookingside. Airbnb og Booking.com får prisene automatisk først når kanalkoblingen (Channex) er slått på. Med iCal sendes bare ledige og opptatte datoer, ikke priser.",
  area: {
    title: (region: string) => `Området: ${region}`,
    titleNone: "Området",
    sourceLive: "SSB",
    sourceSnapshot: "SSB, lagret utdrag",
    sourceTip: (period: string | null) => `Hotellbelegg og pris per rom fra SSB tabell 14176${period ? `, siste måned ${period}` : ""}.`,
    noRegion: (city: string) => `${city} er ikke koblet til en SSB-region ennå. Velg området under Prisregler.`,
    notNorway: "SSB-tall finnes bare for Norge. Her bruker motoren eget belegg, helligdager og arrangementer.",
    noData: "SSB har ikke tall for dette området akkurat nå.",
    chartLabel: "Hotellbelegg per måned, snitt siste år",
    annual: (pct: number) => `Årssnitt ${pct} %`,
    trend: (pts: number | null, price: number | null) =>
      [pts != null ? `belegg ${sign(pts)} poeng` : null, price != null ? `pris per rom ${sign(price)} %` : null].filter(Boolean).join(", "),
    trendLabel: "Siste 3 mnd mot i fjor",
    hotelPrice: "Hotellpris per rom",
    howUsed: (strength: number, max: number) => `Prisene følger sesongen i området: ${strength} % av forskjellen mot årssnittet, maks ±${max} %. Egne sesonger går foran.`,
    off: "Områdets sesong er slått av i prisreglene.",
    eventsTitle: "Arrangementer i nærheten",
    eventsNotConfigured: "Ikke koblet til. Legg inn en gratis Ticketmaster-nøkkel (TICKETMASTER_API_KEY), så hentes konserter, sport og festivaler i området. Til da teller bare arrangementer du legger inn selv.",
    eventsNone: "Ingen arrangementer funnet de neste 120 dagene.",
    eventsError: (e: string) => `Fikk ikke hentet arrangementer (${e}).`,
    eventsAi: "AI-en ser disse når den går over prisene, og hever prisen ved store arrangementer.",
    addAsEvent: "+15 %",
    addAsEventTitle: (name: string) => `Legg til «${name}» som eget arrangement med +15 %`,
    added: "Lagt til",
    more: (n: number) => `+ ${n} til`,
  },
  rules: {
    title: "Prisregler",
    sub: (name: string) => `Grenser og regler for ${name}`,
    basePrice: "Grunnpris",
    minPrice: "Minstepris",
    maxPrice: "Makspris",
    none: "Ingen",
    weekend: "Helgetillegg %",
    lastMinuteDays: "Siste liten: dager før",
    lastMinutePct: "Siste liten-rabatt %",
    gapPct: "Rabatt for korte hull %",
    maxChange: "Maks endring per gang %",
    areaOn: "Følg sesongen i området (SSB)",
    areaStrength: "Styrke %",
    areaMax: "Maks ± %",
    region: "Område",
    regionAuto: (name: string | null) => `Automatisk${name ? ` (${name})` : ""}`,
    useAi: "La AI justere enkeltdatoer",
    aiMax: "AI maks ± %",
    save: "Lagre regler",
    saving: "Lagrer …",
    saved: "Reglene er lagret. Forslagene er regnet ut på nytt.",
    reset: "Standard",
    minOverMax: "Minstepris kan ikke være høyere enn makspris.",
    guard: (pct: number) => `Halvautomatisk bruker bare endringer innenfor ±${pct} % av dagens pris, og aldri under minstepris eller over makspris.`,
  },
  semi: {
    title: "Halvautomatisk",
    on: (small: number, large: number) =>
      `Halvautomatisk er på. ${small} ${small === 1 ? "liten endring" : "små endringer"} er brukt nå, og prisjobben gjør det samme hver natt. ${large} ${large === 1 ? "større endring venter" : "større endringer venter"} på deg.`,
    statusOn: (small: number, large: number) => `På. Neste kjøring bruker ${small} små endringer selv. ${large} større venter på deg i tabellen.`,
    statusOff: "Av. Du godkjenner alle prisendringer selv.",
    applyLarge: "Bruk de større også",
  },
};

export type PricingAreaText = typeof nb;

const en: PricingAreaText = {
  why: "Suggestions are based on your own occupancy and booking pace, gaps between bookings, weekday, public and school holidays, lead time, hotel occupancy in the area (Statistics Norway) and nearby events. We have no prices from other hosts in the area.",
  channelsNote:
    "Prices are saved to the calendar and apply right away on your own booking site. Airbnb and Booking.com only get prices automatically once the channel connection (Channex) is switched on. iCal only sends available and booked dates, not prices.",
  area: {
    title: (region: string) => `Area: ${region}`,
    titleNone: "Area",
    sourceLive: "Statistics Norway",
    sourceSnapshot: "Statistics Norway, saved extract",
    sourceTip: (period: string | null) => `Hotel occupancy and price per room from Statistics Norway table 14176${period ? `, latest month ${period}` : ""}.`,
    noRegion: (city: string) => `${city} is not linked to a Statistics Norway region yet. Choose the area under Pricing rules.`,
    notNorway: "Statistics Norway data only covers Norway. Here the engine uses your own occupancy, holidays and events.",
    noData: "Statistics Norway has no figures for this area right now.",
    chartLabel: "Hotel occupancy by month, average of recent years",
    annual: (pct: number) => `Yearly average ${pct}%`,
    trend: (pts: number | null, price: number | null) =>
      [pts != null ? `occupancy ${sign(pts)} pts` : null, price != null ? `price per room ${sign(price)}%` : null].filter(Boolean).join(", "),
    trendLabel: "Last 3 months vs. last year",
    hotelPrice: "Hotel price per room",
    howUsed: (strength: number, max: number) => `Prices follow the area's season: ${strength}% of the difference from the yearly average, at most ±${max}%. Your own seasons take priority.`,
    off: "The area season is switched off in the pricing rules.",
    eventsTitle: "Events nearby",
    eventsNotConfigured: "Not connected. Add a free Ticketmaster key (TICKETMASTER_API_KEY) to fetch concerts, sports and festivals in the area. Until then only events you add yourself count.",
    eventsNone: "No events found in the next 120 days.",
    eventsError: (e: string) => `Could not fetch events (${e}).`,
    eventsAi: "The AI sees these when it reviews prices and raises prices for big events.",
    addAsEvent: "+15%",
    addAsEventTitle: (name: string) => `Add “${name}” as your own event with +15%`,
    added: "Added",
    more: (n: number) => `+ ${n} more`,
  },
  rules: {
    title: "Pricing rules",
    sub: (name: string) => `Limits and rules for ${name}`,
    basePrice: "Base price",
    minPrice: "Minimum price",
    maxPrice: "Maximum price",
    none: "None",
    weekend: "Weekend uplift %",
    lastMinuteDays: "Last minute: days before",
    lastMinutePct: "Last-minute discount %",
    gapPct: "Discount for short gaps %",
    maxChange: "Max change per run %",
    areaOn: "Follow the area season (Statistics Norway)",
    areaStrength: "Strength %",
    areaMax: "Max ± %",
    region: "Area",
    regionAuto: (name: string | null) => `Automatic${name ? ` (${name})` : ""}`,
    useAi: "Let AI adjust single dates",
    aiMax: "AI max ± %",
    save: "Save rules",
    saving: "Saving …",
    saved: "Rules saved. Suggestions have been recalculated.",
    reset: "Default",
    minOverMax: "Minimum price cannot be higher than maximum price.",
    guard: (pct: number) => `Semi-automatic only applies changes within ±${pct}% of today's price, and never below the minimum or above the maximum price.`,
  },
  semi: {
    title: "Semi-automatic",
    on: (small: number, large: number) =>
      `Semi-automatic is on. ${small} small ${small === 1 ? "change was" : "changes were"} applied now, and the pricing job does the same every night. ${large} larger ${large === 1 ? "change is" : "changes are"} waiting for you.`,
    statusOn: (small: number, large: number) => `On. The next run applies ${small} small changes by itself. ${large} larger ones wait for you in the table.`,
    statusOff: "Off. You approve every price change yourself.",
    applyLarge: "Apply the larger ones too",
  },
};

export const pricingAreaText: Record<Locale, PricingAreaText> = { nb, sv: nb, da: nb, fi: en, en };
