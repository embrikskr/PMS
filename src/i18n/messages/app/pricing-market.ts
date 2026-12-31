/**
 * Tekster for skisesong, vinterferier, sammenlignbare boliger og egne sesonger på prissiden.
 * Samme språkdekning som pricing-area.ts: svensk og dansk viser norsk, finsk viser engelsk.
 */
import type { Locale } from "@/i18n/config";

const nb = {
  why: (hasComps: boolean) =>
    `Forslagene bygger på eget belegg og bookingtakt, hull mellom bookinger, ukedag, helligdager, skoleferier i Norge og nabolandene, skisesongen, tid til ankomst, hotellbelegget i området (SSB) og arrangementer i nærheten. ${hasComps ? "Sesongen følger prisene for lignende boliger på samme sted." : "Vi har ikke priser fra andre utleiere på dette stedet ennå."}`,
  comps: {
    title: "Lignende boliger",
    group: (kind: "cabin" | "home", place: string, bedrooms: number) =>
      `${kind === "cabin" ? "Hytter" : "Boliger"} i ${place} med ${bedrooms === 5 ? "5 eller flere soverom" : `${bedrooms} soverom`}`,
    example: "Eksempeltall",
    exampleNote: "Tallene er oppdiktet for å vise hvordan skjermen virker. Ekte tall kommer når markedskilden er koblet til.",
    chart: "Median pris per natt, per måned",
    listings: "Boliger i gruppen",
    median: "Median gjennom året",
    yours: "Din grunnpris",
    diff: (pct: number) => (pct === 0 ? "likt med medianen" : `${Math.abs(pct)} % ${pct > 0 ? "over" : "under"} medianen`),
    how: (strength: number, max: number) => `Prisene dine følger sesongen i gruppen: ${strength} % av forskjellen mot årssnittet, maks ±${max} %. Egne sesonger går foran.`,
    off: "Sesongen fra lignende boliger er slått av i prisreglene.",
    source: (date: string) => `Kilde: AirROI (www.airroi.com), hentet ${date}. Tallene er anslag.`,
    none: (place: string) => `Ingen tall for lignende boliger i ${place} ennå. Prisene følger hotellbelegget i området og skisesongen.`,
  },
  winter: {
    title: "Skisesong og vinterferier",
    season: (place: string) => `Skisesong i ${place}`,
    estimated: "anslag",
    note: "Skisentrene kan endre datoene etter snøforholdene.",
    norway: "Norge",
    norwayWeeks: "de fleste uke 8, noen uke 7 eller 9",
    countries: { dk: "Danmark", se: "Sverige", nl: "Nederland" },
  },
  rules: {
    seasons: "Egne sesonger",
    seasonsNote: "Egne sesonger går foran sesongen i området og lignende boliger.",
    noSeasons: "Ingen egne sesonger.",
    name: "Navn",
    namePh: "F.eks. Høysesong vinter",
    from: "Fra",
    to: "Til og med",
    day: "dag",
    month: "måned",
    pct: "Pris ± %",
    add: "Legg til sesong",
    remove: (name: string) => `Slett ${name || "sesongen"}`,
    needName: "Gi hver sesong et navn.",
    market: "Marked og ski",
    compsOn: "Følg prisene for lignende boliger",
    strength: "Styrke %",
    max: "Maks ± %",
    skiOn: "Ta hensyn til skisesongen",
    skiPct: "Skisesong % (uten markedstall)",
    destination: "Skidestinasjon",
    destAuto: (name: string | null) => `Automatisk (${name ?? "ingen"})`,
    destNone: "Ingen",
    breaksOn: "Øk prisen i vinterferien i nabolandene",
    breaksNote: "Den høyeste av norsk ferie og naboland gjelder, de legges ikke sammen.",
  },
};

export type PricingMarketText = typeof nb;

const en: PricingMarketText = {
  why: (hasComps) =>
    `Suggestions are based on your own occupancy and booking pace, gaps between bookings, weekday, public holidays, school holidays in Norway and neighbouring countries, the ski season, lead time, hotel occupancy in the area (Statistics Norway) and nearby events. ${hasComps ? "The season follows prices for similar homes in the same place." : "We have no prices from other hosts in this place yet."}`,
  comps: {
    title: "Similar homes",
    group: (kind, place, bedrooms) => `${kind === "cabin" ? "Cabins" : "Homes"} in ${place} with ${bedrooms === 5 ? "5 or more bedrooms" : `${bedrooms} ${bedrooms === 1 ? "bedroom" : "bedrooms"}`}`,
    example: "Example figures",
    exampleNote: "These figures are made up to show how the screen works. Real figures arrive once the market source is connected.",
    chart: "Median price per night, by month",
    listings: "Homes in the group",
    median: "Median through the year",
    yours: "Your base price",
    diff: (pct) => (pct === 0 ? "same as the median" : `${Math.abs(pct)}% ${pct > 0 ? "above" : "below"} the median`),
    how: (strength, max) => `Your prices follow the season in the group: ${strength}% of the difference from the yearly average, at most ±${max}%. Your own seasons take priority.`,
    off: "The season from similar homes is switched off in the pricing rules.",
    source: (date) => `Source: AirROI (www.airroi.com), fetched ${date}. The figures are estimates.`,
    none: (place) => `No figures for similar homes in ${place} yet. Prices follow hotel occupancy in the area and the ski season.`,
  },
  winter: {
    title: "Ski season and winter breaks",
    season: (place) => `Ski season in ${place}`,
    estimated: "estimate",
    note: "Ski resorts may change the dates depending on snow.",
    norway: "Norway",
    norwayWeeks: "most in week 8, some in week 7 or 9",
    countries: { dk: "Denmark", se: "Sweden", nl: "Netherlands" },
  },
  rules: {
    seasons: "Your own seasons",
    seasonsNote: "Your own seasons take priority over the area and similar homes.",
    noSeasons: "No seasons of your own.",
    name: "Name",
    namePh: "E.g. Winter high season",
    from: "From",
    to: "To (inclusive)",
    day: "day",
    month: "month",
    pct: "Price ± %",
    add: "Add season",
    remove: (name) => `Delete ${name || "the season"}`,
    needName: "Give every season a name.",
    market: "Market and ski",
    compsOn: "Follow prices for similar homes",
    strength: "Strength %",
    max: "Max ± %",
    skiOn: "Take the ski season into account",
    skiPct: "Ski season % (without market data)",
    destination: "Ski destination",
    destAuto: (name) => `Automatic (${name ?? "none"})`,
    destNone: "None",
    breaksOn: "Raise prices in neighbouring countries' winter breaks",
    breaksNote: "The highest of the Norwegian and neighbouring breaks applies; they are not added together.",
  },
};

export const pricingMarketText: Record<Locale, PricingMarketText> = { nb, sv: nb, da: nb, fi: en, en };
