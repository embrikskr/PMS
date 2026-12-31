/**
 * Nettsøk etter arrangementer og priser i nærheten. Ren modul (ingen nettverk), så reglene kan testes.
 *
 * AI-en søker, men koden bestemmer hva som slipper gjennom:
 * - Hvert funn må ha en kilde som faktisk var i søkeresultatet, med lenke.
 * - En pris må stå i teksten kilden er sitert med. Ellers forkastes den.
 * - Et arrangement der datoen ikke står i sitatet, vises til verten, men brukes ikke i prisene.
 * - Annonsesider som forbyr automatisk innhenting (BLOCKED_DOMAINS), er sperret i søket og siles bort igjen her.
 * - Prisene brukes bare når det er nok av dem fra flere kilder (usablePrices).
 */
import { addDaysISO, type ISODate } from "./../dates";
import type { AreaEvent } from "./area";
import type { SkiDestination } from "./ski";

export type ResearchArea = { key: string; place: string; country: "NO" | "SE" | "DK" | "FI" };
export type ResearchKind = "events" | "prices";

export type WebEvent = AreaEvent & { to: ISODate; source: string; dateChecked: boolean };
export type WebPrice = {
  name: string;
  /** Kroner per natt. Ukespriser er delt på sju. */
  perNight: number;
  perWeek: boolean;
  guests: number | null;
  /** Perioden slik kilden oppgir den, f.eks. «vinter 2026/27». */
  period: string | null;
  url: string;
  source: string;
};

export type Research = {
  place: string;
  /** web = AI-søk, manual = funnet og lest for hånd (demoen). */
  origin: "web" | "manual";
  events: { items: WebEvent[]; searchedAt: string } | null;
  prices: { items: WebPrice[]; searchedAt: string } | null;
};

/** Et utsagn fra søket med kilden det er sitert fra. */
export type Claim = { text: string; url: string; title: string; cited: string };

const COUNTRIES: Record<string, ResearchArea["country"]> = {
  no: "NO", nor: "NO", norge: "NO", norway: "NO", noreg: "NO", se: "SE", sverige: "SE", sweden: "SE", dk: "DK", danmark: "DK", denmark: "DK", fi: "FI", finland: "FI", suomi: "FI",
};

/** Stedet det søkes for. Alle boliger på samme sted deler søk. Stedsnavnet kommer fra kunden, så bare bokstaver slipper gjennom. */
export function researchAreaFor(p: { city?: string | null; country?: string | null; ski?: SkiDestination | null }): ResearchArea | null {
  if (p.ski) return { key: `ski:${p.ski.id}`, place: p.ski.name, country: "NO" };
  const country = COUNTRIES[(p.country ?? "").trim().toLowerCase()];
  const place = (p.city ?? "").replace(/[^\p{L}\s-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 40);
  return country && place.length >= 2 ? { key: `${country}:${place.toLowerCase()}`, place, country } : null;
}

/**
 * Sider vi ikke bruker. Airbnb (vilkår 11.1), Booking.com (A15.2) og Finn.no (punkt 6) forbyr
 * automatisk innhenting uttrykkelig (lest 31.12.2026). Resten er annonsesider og samlesider der
 * vi ikke har lest vilkårene, og er sperret for sikkerhets skyld.
 */
export const BLOCKED_DOMAINS = [
  "airbnb.com", "airbnb.no", "airbnb.se", "airbnb.dk", "airbnb.fi", "airbnb.co.uk", "airbnb.de", "airbnb.nl",
  "booking.com", "finn.no",
  "vrbo.com", "abritel.fr", "fewo-direkt.de", "expedia.com", "expedia.no", "expedia.se", "expedia.dk", "expedia.fi", "expedia.co.uk", "hotels.com",
  "agoda.com", "trip.com", "tripadvisor.com", "tripadvisor.no", "trivago.com", "trivago.no", "kayak.com", "kayak.no", "momondo.no", "google.com",
  "holidu.no", "holidu.com", "hometogo.no", "hometogo.com", "globalrentalhub.com", "vacation-apartments.com", "landfolk.com", "novasol.no", "novasol.com", "blocket.se",
  "airdna.co", "airroi.com",
] as const;

const BLOCKED_NAMES = new Set(["airbnb", "booking", "finn", "vrbo", "expedia", "hotels", "agoda", "tripadvisor", "trivago", "kayak", "momondo", "holidu", "hometogo", "novasol", "airdna", "airroi"]);

/** Domenet til en lenke, uten www. Null når lenken ikke er https eller siden er sperret. */
export function allowedSource(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return null;
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    if (BLOCKED_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`))) return null;
    // Landversjoner som ikke står i listen, f.eks. airbnb.es eller hotels.no.
    const parts = host.split(".");
    const name = parts.at(-2) === "co" || parts.at(-2) === "com" ? parts.at(-3) : parts.at(-2);
    return name && BLOCKED_NAMES.has(name) ? null : host;
  } catch {
    return null;
  }
}

const MONTHS: string[][] = [
  ["jan"], ["feb"], ["mar", "maalis"], ["apr", "huhti"], ["mai", "maj", "may", "touko"], ["jun", "kesä"], ["jul", "heinä"], ["aug", "elo"], ["sep", "syys"], ["okt", "oct", "loka"], ["nov", "marras"], ["des", "dec", "joulu"],
];

/** Står startdatoen i teksten? Godtar «6. februar», «Feb 6», «6.2.», «06/02» og «2027-02-06». */
export function mentionsDate(text: string, date: ISODate): boolean {
  const s = text.toLowerCase();
  if (s.includes(date)) return true;
  const m = Number(date.slice(5, 7));
  const d = Number(date.slice(8, 10));
  if (new RegExp(`(?<!\\d)0?${d}[./]\\s?0?${m}(?!\\d)`).test(s)) return true;
  const month = `(?:${MONTHS[m - 1].join("|")})`;
  // «6. februar», også som start på et tidsrom: «6.–8. februar», «6 to 8 February».
  const dayFirst = new RegExp(`(?<!\\d)0?${d}\\.?(?:\\s?(?:-|–|—|to|til|till|og|and)\\s?\\d{1,2}\\.?)?\\s+${month}`);
  return dayFirst.test(s) || new RegExp(`(?<!\\p{L})${month}\\p{L}*\\.?\\s+0?${d}(?!\\d)`, "u").test(s);
}

/** Står beløpet i teksten? Tusenskille med mellomrom, punktum eller komma godtas. Bare norske kroner. */
export function mentionsAmount(text: string, amount: number): boolean {
  const s = text.replace(/(\d)[\s.,\u00a0\u202f](?=\d{3}(?!\d))/g, "$1");
  if (!new RegExp(`(?<!\\d)${amount}(?!\\d)`).test(s)) return false;
  return /\bkr|kr\b|nok|kroner|,-/i.test(text) || !/€|\$|£|\b(eur|usd|gbp|sek|dkk)\b/i.test(text);
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const realDate = (d: string) => ISO.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d);
/** Tekst fra nettet går videre til AI-en og skjermen: én linje, uten tegnene listen vår er bygget med. */
const clean = (s: string | null | undefined, max: number) => (s ?? "").replace(/[\u0000-\u001f<>[\]|]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export type FoundEvent = { claim: number; name: string; from: string; to: string; venue: string | null };
export type FoundPrice = { claim: number; name: string; amount: number; unit: "night" | "week"; guests: number | null; period: string | null };

const claimAt = (claims: Claim[], i: number) => {
  const c = claims[i];
  const source = c ? allowedSource(c.url) : null;
  return c && source ? { c, source } : null;
};

export function checkEvents(found: FoundEvent[], claims: Claim[], range: { from: ISODate; to: ISODate }): WebEvent[] {
  const out = new Map<string, WebEvent>();
  for (const e of found) {
    const hit = claimAt(claims, e.claim);
    const name = clean(e.name, 120);
    if (!hit || !name || !realDate(e.from) || !realDate(e.to) || e.to < e.from || e.to < range.from || e.from > range.to) continue;
    // Noe som varer over to uker er en sesong eller utstilling, ikke en grunn til å endre enkeltnetter.
    if (e.to > addDaysISO(e.from, 14)) continue;
    // Bare det kilden selv sier teller, ikke AI-ens egen setning.
    const dateChecked = mentionsDate(`${hit.c.title} ${hit.c.cited}`, e.from);
    const key = `${e.from}|${name.toLowerCase()}`;
    const prev = out.get(key);
    if (prev && (prev.dateChecked || !dateChecked)) continue;
    out.set(key, { date: e.from, to: e.to, name, venue: clean(e.venue, 80) || null, city: null, url: hit.c.url, segment: null, source: hit.source, dateChecked });
  }
  return [...out.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 40);
}

export function checkPrices(found: FoundPrice[], claims: Claim[]): WebPrice[] {
  const out = new Map<string, WebPrice>();
  for (const p of found) {
    const hit = claimAt(claims, p.claim);
    const amount = Math.round(p.amount);
    if (!hit || !mentionsAmount(hit.c.cited, amount)) continue;
    const perNight = p.unit === "week" ? Math.round(amount / 7) : amount;
    if (perNight < 200 || perNight > 50_000) continue;
    const guests = p.guests && p.guests >= 1 && p.guests <= 60 ? Math.round(p.guests) : null;
    const price: WebPrice = { name: clean(p.name, 80) || hit.source, perNight, perWeek: p.unit === "week", guests, period: clean(p.period, 60) || null, url: hit.c.url, source: hit.source };
    out.set(`${price.source}|${price.name.toLowerCase()}|${perNight}|${price.period ?? ""}`, price);
  }
  return [...out.values()].slice(0, 20);
}

/** Færre priser eller kilder enn dette sier ingenting om prisnivået. */
export const MIN_PRICES = 3;
export const MIN_PRICE_SOURCES = 2;

/** Omtrent hvor mange gjester boligen tar, når det ikke er oppgitt. */
export const guestsFor = (home: { maxGuests?: number | null; bedrooms?: number | null }) => home.maxGuests ?? (home.bedrooms ? home.bedrooms * 2 + 2 : null);

/** Prisene som kan sammenlignes med boligen (omtrent like mange gjester), og om det er nok av dem til å brukes. */
export function usablePrices(items: WebPrice[], guests: number | null): { items: WebPrice[]; enough: boolean; median: number | null } {
  const similar = items.filter((p) => guests != null && p.guests != null && p.guests >= guests * 0.6 && p.guests <= guests * 1.6);
  const enough = similar.length >= MIN_PRICES && new Set(similar.map((p) => p.source)).size >= MIN_PRICE_SOURCES;
  const s = similar.map((p) => p.perNight).sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return { items: similar, enough, median: s.length ? Math.round(s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2) : null };
}

/** Det prismotorens AI får se av prisene. Null når det er for få. */
export function aiWebPrices(r: Research | null, guests: number | null) {
  const u = usablePrices(r?.prices?.items ?? [], guests);
  if (!u.enough) return null;
  return { medianPerNight: u.median, prices: u.items.map(({ perNight, guests: g, period }) => ({ perNight, guests: g, period })) };
}

/** Arrangementene AI-en får se: Ticketmaster og nettsøket samlet, uten dobbeltoppføringer og uten usikre datoer. */
export function eventsForAi(ticketmaster: AreaEvent[], r: Research | null): AreaEvent[] {
  const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\d]/gu, "");
  const seen = new Set(ticketmaster.map((e) => `${e.date}|${norm(e.name)}`));
  return [...ticketmaster, ...(r?.events?.items ?? []).filter((e) => e.dateChecked && !seen.has(`${e.date}|${norm(e.name)}`))];
}

/**
 * Demoen har ingen AI-nøkkel. Funnene for Trysil er ekte, men funnet og lest for hånd 31.12.2026
 * (skistar.com, trysilhytte.com og hytteritrysil.no), og skjermen sier det.
 */
export function manualResearch(area: ResearchArea | null): Research | null {
  if (area?.key !== "ski:trysil") return null;
  const at = "2026-12-31T12:00:00.000Z";
  const ski = "https://skistar.com/en/inspiration/events/events-in-trysil";
  const ev = (date: ISODate, to: ISODate, name: string): WebEvent => ({ date, to, name, venue: null, city: "Trysil", url: ski, segment: null, source: "skistar.com", dateChecked: true });
  const hyttegrend = (guests: number, perNight: number): WebPrice => ({ name: `Trysil Hyttegrend, hytte for ${guests}`, perNight, perWeek: false, guests, period: "vinter 2026/27, fra-pris", url: "https://trysilhytte.com/houses-rooms/rates/", source: "trysilhytte.com" });
  const hytter = (name: string, guests: number, perNight: number): WebPrice => ({ name, perNight, perWeek: false, guests, period: null, url: "https://hytteritrysil.no/search-results-2/", source: "hytteritrysil.no" });
  return {
    place: area.place,
    origin: "manual",
    events: {
      searchedAt: at,
      items: [
        ev("2027-02-06", "2027-02-06", "Birk Ruud Session"),
        ev("2027-04-05", "2027-04-09", "Slopestyle European Cup"),
        ev("2027-04-16", "2027-04-18", "Winterend Trysil"),
        ev("2027-04-17", "2027-04-17", "Busi Tour Trysil"),
      ],
    },
    prices: {
      searchedAt: at,
      items: [hyttegrend(4, 1385), hyttegrend(6, 2080), hytter("Fageråsen 146", 9, 7000), hytter("Olympiahytta", 21, 10000), hytter("Trysil Mountain Palace", 26, 23000), hytter("Trysil Mountain Chalet", 30, 12000)],
    },
  };
}
