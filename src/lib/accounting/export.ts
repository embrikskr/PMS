import { ACCOUNT_NAMES } from "./accounts";
import { splitVat } from "./ledger";
import type { AccountMap, JournalEntry } from "./types";

export type ExportFormat = "tripletex" | "fiken" | "hovedbok";

export const EXPORT_FORMATS: { id: ExportFormat; name: string; description: string }[] = [
  {
    id: "tripletex",
    name: "Tripletex",
    description: "Bilagsimport (CSV). Bruttobeløp med mva-kode, Tripletex beregner mva selv.",
  },
  {
    id: "fiken",
    name: "Fiken",
    description: "Debet/kredit med mva-kode, klar for fri postering eller regnskapsfører.",
  },
  {
    id: "hovedbok",
    name: "Hovedbok (generell)",
    description: "Netto og mva på egne linjer. Passer PowerOffice, Visma og regnskapsfører.",
  },
];

/** Øre → «1234,50» (ingen tusenskille, komma som desimaltegn). */
export function amountNo(minor: number): string {
  const neg = minor < 0;
  const abs = Math.abs(minor);
  const s = `${Math.floor(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
  return neg ? `-${s}` : s;
}

/** CSV-felt med semikolon som skilletegn. */
function cell(v: string | number | undefined | null): string {
  const s = v == null ? "" : String(v);
  // Hindre formelinjeksjon når filen åpnes i Excel.
  const safe = /^[=+@\t\r]/.test(s) || (/^-/.test(s) && !/^-\d/.test(s)) ? `'${s}` : s;
  return /[;"\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const row = (cells: (string | number | undefined | null)[]) => cells.map(cell).join(";");

export function exportJournal(entries: JournalEntry[], format: ExportFormat, accounts: AccountMap): string {
  const lines: string[] = [];
  if (format === "tripletex") {
    lines.push(row(["Bilagsnummer", "Dato", "Beskrivelse", "Kontonummer", "Mva-kode", "Beløp", "Avdeling"]));
    for (const e of entries)
      for (const l of e.lines)
        lines.push(row([e.voucher, e.date, l.description ? `${e.description} – ${l.description}` : e.description, l.account, l.vatCode ?? "", amountNo(l.amount), l.department]));
  } else if (format === "fiken") {
    lines.push(row(["Dato", "Bilag", "Beskrivelse", "Debetkonto", "Kreditkonto", "Beløp", "Mva-kode", "Prosjekt"]));
    for (const e of entries)
      for (const l of e.lines) {
        const debit = l.amount >= 0;
        lines.push(row([e.date, e.voucher, l.description ? `${e.description} – ${l.description}` : e.description, debit ? l.account : "", debit ? "" : l.account, amountNo(Math.abs(l.amount)), l.vatCode ?? "", l.department]));
      }
  } else {
    lines.push(row(["Bilag", "Dato", "Konto", "Kontonavn", "Beskrivelse", "Mva-kode", "Debet", "Kredit", "Avdeling"]));
    for (const e of entries)
      for (const l of e.lines)
        for (const x of splitVat(l, accounts.outputVat, accounts.inputVat))
          lines.push(row([e.voucher, e.date, x.account, ACCOUNT_NAMES[x.account] ?? "", x.description ? `${e.description} – ${x.description}` : e.description, x.vatCode ?? "", x.amount > 0 ? amountNo(x.amount) : "", x.amount < 0 ? amountNo(-x.amount) : "", x.department]));
  }
  // BOM så Excel leser æøå riktig.
  return "﻿" + lines.join("\r\n") + "\r\n";
}
