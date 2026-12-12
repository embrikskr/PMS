/**
 * Kommuner og besøksbidrag (overnattingsavgift) i Norge. Datadrevet: oppdater listen her når
 * departementet godkjenner flere planer eller kommunene kunngjør lokal forskrift.
 *
 * Kilder (kontrollert 12.12.2026):
 * - Spørsmål og svar om besøksbidrag, Nærings- og fiskeridepartementet:
 *   https://www.regjeringen.no/no/tema/naringsliv/reiseliv/besoksbidrag/id3139795/
 * - Besøksbidragsloven: https://lovdata.no/dokument/NL/lov/2025-06-20-104
 * - Forskrift om overnattingsavgift til kommunene: https://lovdata.no/dokument/LTI/forskrift/2026-05-22-895
 * - Tolkningsuttalelse om avgiftsplikt og beregningsgrunnlag:
 *   https://www.regjeringen.no/contentassets/879413ba151743ca8683000dcf7dd003/tolkningsuttalelse-om-avgiftsplikt-og-beregningsgrunnlag-for-overnattingsavgiften.pdf
 * - Pressemeldinger om godkjente planer (se sourceUrl per kommune).
 *
 * Bekreftet fra regjeringen.no: sats 3 % av vederlaget ekskl. mva (§ 2-3), mva kommer i tillegg,
 * opphold under 30 døgn sammenhengende, tidligst innkreving 1.1.2027, og hvilke kommuner som har
 * fått planen godkjent.
 *
 * UBEKREFTET (må sjekkes mot kommunens kunngjorte forskrift før bruk):
 * - Lokal startdato. 1.1.2027 for Tromsø, Vågan, Lyngen og Vega er hentet fra en uoffisiell
 *   oversikt (besoksbidrag.no/kommuner), ikke fra kommunenes forskrifter. Stranda har 1.1.2027
 *   fra tidligere prosjektnotat. Lofoten-kommunene godkjent 10.12.2026 har ingen kjent startdato
 *   og beregnes derfor ikke før verten legger inn datoen selv.
 * - Kommunenummer for kommunene utover Tromsø, Vågan og Stranda er fra SSBs 2024-inndeling etter
 *   hukommelsen og ikke kontrollert mot SSB i dette arbeidet.
 * - Eventuell sesongavgrensning i lokal forskrift (ingen kjent).
 */
export type LevyStatus =
  | "in_force" // lokal forskrift vedtatt og startdato bekreftet fra kommunen
  | "approved" // plan godkjent av departementet; startdato ikke bekreftet fra kommunen
  | "applied" // plan sendt inn / på høring, ikke godkjent
  | "declined"; // søknad ikke godkjent

export interface MunicipalityLevy {
  /** Kommunenummer (2024-inndeling). */
  code: string;
  name: string;
  county: string;
  status: LevyStatus;
  /** Andel av vederlaget ekskl. mva. */
  rate: number;
  /** Første natt avgiften gjelder. null = ikke kjent, beregnes ikke. */
  validFrom: string | null;
  validTo: string | null;
  /** Er startdatoen bekreftet fra kommunens kunngjorte forskrift? */
  startConfirmed: boolean;
  /** Dato planen ble godkjent av departementet. */
  approvedOn: string | null;
  sourceUrl: string;
  /** Sist kontrollert mot kilden. */
  checkedAt: string;
  /** Steder i kommunen (brukes for å foreslå kommune ut fra eiendommens sted). */
  places?: string[];
  note?: string;
}

/** Nasjonal sats og grense, besøksbidragsloven § 2-3 og § 2-1 fjerde ledd. */
export const NO_LEVY_RATE = 0.03;
export const NO_LEVY_MAX_NIGHTS = 30;
export const REGISTRY_CHECKED_AT = "2026-12-12";

const QA_URL = "https://www.regjeringen.no/no/tema/naringsliv/reiseliv/besoksbidrag/id3139795/";
const LOFOTEN_URL = "https://www.regjeringen.no/no/aktuelt/ny-side10/id3196636/";
const VEGA_URL = "https://www.regjeringen.no/no/aktuelt/vega-kommune-far-innfore-besoksbidrag/id3195291/";
const LYNGEN_URL = "https://www.regjeringen.no/no/aktuelt/lyngen-kommune-far-innfore-besoksbidrag/id3192507/";
const STRANDA_URL = "https://kommunikasjon.ntb.no/pressemelding/19121616/stranda-kommune-far-innfore-besoksbidrag";

const approved = (m: Pick<MunicipalityLevy, "code" | "name" | "county" | "approvedOn" | "sourceUrl"> & Partial<MunicipalityLevy>): MunicipalityLevy => ({
  status: "approved",
  rate: NO_LEVY_RATE,
  validFrom: null,
  validTo: null,
  startConfirmed: false,
  checkedAt: REGISTRY_CHECKED_AT,
  ...m,
});

const pending = (code: string, name: string, county: string, sourceUrl: string, status: LevyStatus = "applied", note?: string): MunicipalityLevy => ({
  code,
  name,
  county,
  status,
  rate: NO_LEVY_RATE,
  validFrom: null,
  validTo: null,
  startConfirmed: false,
  approvedOn: null,
  sourceUrl,
  checkedAt: REGISTRY_CHECKED_AT,
  note,
});

const UNCONFIRMED_START = "Startdato 1.1.2027 er ikke bekreftet mot kommunens kunngjorte forskrift.";
const NO_START = "Plan godkjent, men startdato er ikke kunngjort. Beregnes ikke før du legger inn datoen.";

export const MUNICIPALITY_LEVIES: MunicipalityLevy[] = [
  approved({ code: "5501", name: "Tromsø", county: "Troms", approvedOn: "2026-10-28", validFrom: "2027-01-01", sourceUrl: "https://www.regjeringen.no/no/aktuelt/ny-side/id3184411/", places: ["Tromsø", "Kvaløysletta", "Tromsdalen"], note: UNCONFIRMED_START }),
  approved({ code: "1865", name: "Vågan", county: "Nordland", approvedOn: "2026-10-28", validFrom: "2027-01-01", sourceUrl: "https://www.regjeringen.no/no/aktuelt/ny-side3/id3184413/", places: ["Svolvær", "Henningsvær", "Kabelvåg"], note: UNCONFIRMED_START }),
  approved({ code: "1525", name: "Stranda", county: "Møre og Romsdal", approvedOn: "2026-10-28", validFrom: "2027-01-01", sourceUrl: STRANDA_URL, places: ["Stranda", "Geiranger", "Hellesylt"], note: UNCONFIRMED_START }),
  approved({ code: "5536", name: "Lyngen", county: "Troms", approvedOn: "2026-11-12", validFrom: "2027-01-01", sourceUrl: LYNGEN_URL, places: ["Lyngseidet"], note: UNCONFIRMED_START }),
  approved({ code: "1815", name: "Vega", county: "Nordland", approvedOn: "2026-11-30", validFrom: "2027-01-01", sourceUrl: VEGA_URL, places: ["Vega"], note: UNCONFIRMED_START }),
  approved({ code: "1860", name: "Vestvågøy", county: "Nordland", approvedOn: "2026-12-10", sourceUrl: LOFOTEN_URL, places: ["Leknes", "Stamsund", "Ballstad"], note: NO_START }),
  approved({ code: "1859", name: "Flakstad", county: "Nordland", approvedOn: "2026-12-10", sourceUrl: LOFOTEN_URL, places: ["Ramberg", "Nusfjord"], note: NO_START }),
  approved({ code: "1874", name: "Moskenes", county: "Nordland", approvedOn: "2026-12-10", sourceUrl: LOFOTEN_URL, places: ["Reine", "Å", "Hamnøy", "Sørvågen"], note: NO_START }),
  approved({ code: "1857", name: "Værøy", county: "Nordland", approvedOn: "2026-12-10", sourceUrl: LOFOTEN_URL, places: ["Værøy"], note: NO_START }),
  approved({ code: "1856", name: "Røst", county: "Nordland", approvedOn: "2026-12-10", sourceUrl: LOFOTEN_URL, places: ["Røst"], note: NO_START }),
  // Søkt eller på høring: vises, men beregnes ikke.
  pending("5530", "Senja", "Troms", VEGA_URL, "applied", "Søknad til behandling per 30.11.2026."),
  pending("1804", "Bodø", "Nordland", STRANDA_URL, "applied", "Søknad til behandling per 28.10.2026."),
  pending("5534", "Karlsøy", "Troms", VEGA_URL, "declined", "Planen ble ikke godkjent (per 30.11.2026)."),
];

export const LEVY_STATUS_LABEL: Record<LevyStatus, string> = {
  in_force: "Vedtatt",
  approved: "Godkjent",
  applied: "Søkt, ikke trådt i kraft",
  declined: "Ikke godkjent",
};

export const LEVY_SOURCES = [
  { label: "Spørsmål og svar om besøksbidrag (regjeringen.no)", url: QA_URL },
  { label: "Besøksbidragsloven (Lovdata)", url: "https://lovdata.no/dokument/NL/lov/2025-06-20-104" },
  { label: "Forskrift om overnattingsavgift til kommunene (Lovdata)", url: "https://lovdata.no/dokument/LTI/forskrift/2026-05-22-895" },
];

export function findMunicipality(code: string | null | undefined, list: MunicipalityLevy[] = MUNICIPALITY_LEVIES): MunicipalityLevy | null {
  return (code && list.find((m) => m.code === code)) || null;
}

/** Foreslår kommunenummer ut fra stedsnavn når eiendommen mangler kommune. Bare kommuner i listen. */
export function municipalityFromPlace(place: string | null | undefined, list: MunicipalityLevy[] = MUNICIPALITY_LEVIES): string | null {
  const q = place?.trim().toLowerCase();
  if (!q) return null;
  const hit = list.find((m) => m.name.toLowerCase() === q || m.places?.some((p) => p.toLowerCase() === q));
  return hit?.code ?? null;
}

/** Beregnes avgiften for kommunen (godkjent/vedtatt og kjent startdato)? */
export const isCalculated = (m: MunicipalityLevy) => (m.status === "in_force" || m.status === "approved") && Boolean(m.validFrom);
