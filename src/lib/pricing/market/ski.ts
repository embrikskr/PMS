/**
 * Skidestinasjoner i Norge: hvilke steder som hører til, når heisene går, og hvor destinasjonen ligger.
 * Ren modul, brukes både i prismotoren og i dashbordet.
 *
 * Datoene for 2026/27 er hentet 31.12.2026:
 * - Åpning: Norske alpinanlegg og fjelldestinasjoner (NTB, 27.11.2026).
 * - Stenging: skistar.com (Trysil, Hemsedal), alpinco.com (Hafjell), ellers onthesnow.co.uk,
 *   som gjengir skisentrenes egne planer. Alle kan endres etter snøforholdene.
 * For sesonger vi ikke har datoer for, brukes samme dato som i den siste kjente (merket estimated).
 * Oppdater SEASONS hver høst.
 */
import type { ISODate } from "../dates";

export type SkiDestination = {
  id: string;
  name: string;
  /** Steder (små bokstaver) som hører til destinasjonen. */
  places: string[];
  lat: number;
  lng: number;
  /** Sesongen 2026/27. Åpning null = ikke kjent, da brukes 1. desember. */
  open: ISODate | null;
  close: ISODate;
};

export const SKI_DESTINATIONS: SkiDestination[] = [
  { id: "trysil", name: "Trysil", places: ["trysil", "innbygda", "trysilfjellet"], lat: 61.31, lng: 12.25, open: "2026-11-27", close: "2027-04-18" },
  { id: "hemsedal", name: "Hemsedal", places: ["hemsedal", "ulsåk", "tuv"], lat: 60.86, lng: 8.55, open: "2026-12-05", close: "2027-05-02" },
  { id: "geilo", name: "Geilo", places: ["geilo", "hol", "ustaoset", "hovet"], lat: 60.53, lng: 8.21, open: "2026-11-28", close: "2027-04-18" },
  { id: "hafjell", name: "Hafjell", places: ["hafjell", "øyer", "hunderfossen"], lat: 61.23, lng: 10.45, open: "2026-11-27", close: "2027-04-11" },
  { id: "kvitfjell", name: "Kvitfjell", places: ["kvitfjell", "fåvang", "ringebu"], lat: 61.46, lng: 10.13, open: "2026-11-27", close: "2027-04-11" },
  { id: "skeikampen", name: "Skeikampen", places: ["skeikampen", "gausdal", "svingvoll"], lat: 61.34, lng: 10.08, open: "2026-11-28", close: "2027-04-11" },
  { id: "sjusjoen", name: "Sjusjøen", places: ["sjusjøen"], lat: 61.16, lng: 10.7, open: "2026-12-05", close: "2027-04-12" },
  { id: "norefjell", name: "Norefjell", places: ["norefjell", "krødsherad", "noresund"], lat: 60.2, lng: 9.55, open: "2026-11-28", close: "2027-04-11" },
  { id: "beitostolen", name: "Beitostølen", places: ["beitostølen", "øystre slidre", "beito"], lat: 61.25, lng: 8.91, open: null, close: "2027-04-18" },
  { id: "gol", name: "Gol", places: ["gol", "golsfjellet"], lat: 60.7, lng: 8.95, open: "2026-11-28", close: "2027-04-11" },
  { id: "al", name: "Ål", places: ["ål"], lat: 60.63, lng: 8.56, open: null, close: "2027-04-11" },
  { id: "nesbyen", name: "Nesbyen", places: ["nesbyen", "nes i hallingdal"], lat: 60.57, lng: 9.1, open: "2026-11-27", close: "2027-04-18" },
  { id: "gausta", name: "Gausta", places: ["gausta", "gaustablikk", "rjukan", "tinn"], lat: 59.87, lng: 8.7, open: "2026-12-05", close: "2027-05-03" },
  { id: "rauland", name: "Rauland", places: ["rauland"], lat: 59.72, lng: 8.03, open: "2026-11-28", close: "2027-04-11" },
  { id: "hovden", name: "Hovden", places: ["hovden", "bykle"], lat: 59.56, lng: 7.35, open: "2026-11-27", close: "2027-04-25" },
  { id: "gala", name: "Gålå", places: ["gålå"], lat: 61.5, lng: 9.77, open: "2026-11-27", close: "2027-04-04" },
];

export type SkiSeason = { open: ISODate; close: ISODate; estimated: boolean };

export const isSkiDestinationId = (id: string) => SKI_DESTINATIONS.some((d) => d.id === id);

/** Skidestinasjonen et sted hører til. Valget i prisreglene vinner; «none» slår det av. */
export function skiDestinationFor(place: { city?: string | null; country?: string | null; override?: string | null }): SkiDestination | null {
  if (place.override === "none") return null;
  if (place.override) return SKI_DESTINATIONS.find((d) => d.id === place.override) ?? null;
  const country = (place.country ?? "").toLowerCase();
  if (country && !["no", "nor", "norge", "norway", "noreg"].includes(country)) return null;
  const city = (place.city ?? "").trim().toLowerCase();
  return city ? (SKI_DESTINATIONS.find((d) => d.places.includes(city)) ?? null) : null;
}

/** Skisesongen datoen hører til (sesongåret går fra august til juli). */
export function skiSeasonOn(dest: SkiDestination, date: ISODate): SkiSeason {
  const y = Number(date.slice(0, 4));
  const startYear = Number(date.slice(5, 7)) >= 8 ? y : y - 1;
  const known = Number(dest.close.slice(0, 4)) - 1 === startYear;
  return {
    open: `${startYear}-${(dest.open ?? "2026-12-01").slice(5)}`,
    close: `${startYear + 1}-${dest.close.slice(5)}`,
    estimated: !known || !dest.open,
  };
}

/**
 * open = heisene går. closed = utenfor sesongen i vinterhalvåret (oktober–mai), når
 * det ikke er grunn til å ta vinterpris. off = sommer, da sier skisesongen ingenting.
 */
export function skiStatusOn(dest: SkiDestination, date: ISODate): "open" | "closed" | "off" {
  const s = skiSeasonOn(dest, date);
  // Natten til siste åpningsdag er siste skinatt: gjesten står på ski dagen etter.
  if (date >= s.open && date < s.close) return "open";
  const m = Number(date.slice(5, 7));
  return m >= 10 || m <= 5 ? "closed" : "off";
}

/** Skisesongene som berører perioden, for visning. */
export function skiSeasonsBetween(dest: SkiDestination, from: ISODate, to: ISODate): SkiSeason[] {
  const a = skiSeasonOn(dest, from);
  const b = skiSeasonOn(dest, to);
  return (a.open === b.open ? [a] : [a, b]).filter((s) => s.close >= from && s.open <= to);
}
