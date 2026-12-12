/** Sammenligner navnet fra BankID med navnet på bookingen, og regner ut alder. */

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ø/g, "o")
    .replace(/æ/g, "ae")
    .replace(/[^a-z\s-]/g, " ")
    .split(/[\s-]+/)
    .filter(Boolean);

/**
 * Godtar at bookingen har kortere navn enn BankID ("Kari Nordmann" mot "Kari Elise Nordmann"),
 * men krever at etternavnet og minst ett fornavn finnes.
 */
export function namesMatch(bookingName: string, eidName: string): boolean {
  const a = norm(bookingName);
  const b = new Set(norm(eidName));
  if (a.length === 0 || b.size === 0) return false;
  const last = a[a.length - 1];
  if (!b.has(last)) return false;
  return a.length === 1 || a.slice(0, -1).some((n) => b.has(n));
}

export function ageOn(birthdate: string, on: Date): number {
  const [y, m, d] = birthdate.split("-").map(Number);
  let age = on.getFullYear() - y;
  if (on.getMonth() + 1 < m || (on.getMonth() + 1 === m && on.getDate() < d)) age--;
  return age;
}
