import { format, formatDistanceToNowStrict } from "date-fns";
import { nb } from "date-fns/locale";

export const kr = (n: number) =>
  new Intl.NumberFormat("nb-NO", { style: "currency", currency: "NOK", maximumFractionDigits: 0 }).format(n);

export const num = (n: number) => new Intl.NumberFormat("nb-NO").format(n);

export const pct = (n: number) => `${Math.round(n)} %`;

export const d = (date: Date, f = "d. MMM") => format(date, f, { locale: nb });

export const ago = (date: Date) => formatDistanceToNowStrict(date, { locale: nb, addSuffix: true });

export const range = (a: Date, b: Date) =>
  a.getMonth() === b.getMonth() ? `${format(a, "d.", { locale: nb })}–${format(b, "d. MMM", { locale: nb })}` : `${d(a)} – ${d(b)}`;

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export const statusTone = {
  bekreftet: "green",
  forespørsel: "amber",
  avbestilt: "red",
  innsjekket: "blue",
  fullført: "neutral",
} as const;
