/** CSV for Excel med nordisk oppsett: semikolon, BOM, komma som desimaltegn. */
export type CsvCell = string | number | null | undefined;

/** Øre → «1234,50». */
export function csvAmount(minor: number): string {
  const neg = minor < 0;
  const abs = Math.abs(Math.round(minor));
  return `${neg ? "-" : ""}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
}

function cell(v: CsvCell): string {
  if (v === null || v === undefined) return "";
  let s = typeof v === "number" ? String(v).replace(".", ",") : v;
  // Hindrer at Excel tolker tekst fra brukere (gjestenavn o.l.) som formel.
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s) && !/^-?\d+(,\d+)?$/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: CsvCell[][]): string {
  return "﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
}
