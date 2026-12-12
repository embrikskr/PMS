import type { Period } from "./types";

const MONTHS = ["januar", "februar", "mars", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "desember"];

const utc = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};

const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function addDays(iso: string, days: number): string {
  return fromUtc(utc(iso) + days * 86_400_000);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((utc(b) - utc(a)) / 86_400_000);
}

/** Lokal Date → ISO-dag uten tidssoneforskyvning. */
export function isoDay(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function monthPeriod(year: number, month: number): Period {
  // month: 1–12
  const from = `${year}-${String(month).padStart(2, "0")}-01`;
  const ny = month === 12 ? year + 1 : year;
  const nm = month === 12 ? 1 : month + 1;
  const to = `${ny}-${String(nm).padStart(2, "0")}-01`;
  return { from, to, label: `${MONTHS[month - 1][0].toUpperCase()}${MONTHS[month - 1].slice(1)} ${year}` };
}

/** "2026-11" → periode. */
export function parseMonth(key: string | undefined | null, fallback: string): Period {
  const m = /^(\d{4})-(\d{2})$/.exec(key ?? "");
  if (m) return monthPeriod(Number(m[1]), Number(m[2]));
  const [y, mo] = fallback.split("-").map(Number);
  return monthPeriod(y, mo);
}

export const monthKey = (p: Period) => p.from.slice(0, 7);

/** Forrige N måneder (inkl. den som inneholder `today`), nyeste først. */
export function recentMonths(today: string, count: number): Period[] {
  let [y, m] = today.split("-").map(Number);
  const out: Period[] = [];
  for (let i = 0; i < count; i++) {
    out.push(monthPeriod(y, m));
    m -= 1;
    if (m === 0) {
      m = 12;
      y -= 1;
    }
  }
  return out;
}

/** Norsk mva-termin (6 terminer à 2 måneder). */
export function vatTerm(year: number, term: number): Period {
  const startMonth = (term - 1) * 2 + 1;
  const a = monthPeriod(year, startMonth);
  const b = monthPeriod(year, startMonth + 1);
  return { from: a.from, to: b.to, label: `${term}. termin ${year} (${MONTHS[startMonth - 1]}–${MONTHS[startMonth]})` };
}

export function termOf(iso: string): { year: number; term: number } {
  const [y, m] = iso.split("-").map(Number);
  return { year: y, term: Math.ceil(m / 2) };
}

/**
 * Frist for mva-melding (alminnelig tomånedlig termin): 10. april, 10. juni, 31. august,
 * 10. oktober, 10. desember og 10. februar året etter.
 */
export function vatDueDate(year: number, term: number): string {
  const due: [number, number, number][] = [
    [year, 4, 10],
    [year, 6, 10],
    [year, 8, 31],
    [year, 10, 10],
    [year, 12, 10],
    [year + 1, 2, 10],
  ];
  const [y, m, d] = due[term - 1];
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Antall netter av oppholdet [checkIn, checkOut) som faller i perioden. */
export function nightsInPeriod(checkIn: string, checkOut: string, p: Period): number {
  const start = checkIn > p.from ? checkIn : p.from;
  const end = checkOut < p.to ? checkOut : p.to;
  return Math.max(0, daysBetween(start, end));
}

export const inPeriod = (iso: string, p: Period) => iso >= p.from && iso < p.to;

export function formatIsoDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

export function shortDate(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d}. ${MONTHS[m - 1].slice(0, 3)}`;
}
