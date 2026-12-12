/**
 * Utbetalingsoversikt for vaskere: hva du skylder hver vasker for en måned.
 *
 * Regler:
 *  - Vasker med timesats: registrerte timer (start til ferdig i vaskeappen) × timesats.
 *  - Ellers: sats per vask på eiendommen for vaskeoppgaver. Har oppgaven en egen kostnad, brukes den.
 *  - Bare ferdige oppgaver telles, på måneden oppgaven hadde frist.
 * Ren funksjon (ingen I/O), så den kan testes direkte.
 */
import type { Task } from "@/lib/app/types";
import { isoDay } from "@/lib/ops/time";
import type { Cleaner, PropertyCleaning, TaskReport } from "./store";

export interface PayoutLine {
  taskId: string;
  day: string;
  title: string;
  propertyId: string;
  minutes: number | null;
  amount: number;
  basis: "timer" | "per_vask" | "oppgavekostnad" | "mangler_sats" | "mangler_tid";
}

export interface PayoutRow {
  /** null = navnet finnes på oppgaver, men ikke i vaskerlisten. */
  cleanerId: string | null;
  name: string;
  tasks: number;
  minutes: number;
  amount: number;
  /** Oppgaver vi ikke kunne prise (mangler sats eller registrert tid). */
  unpriced: number;
  hourlyRate: number | null;
  lines: PayoutLine[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function computePayouts(input: {
  /** "2026-12" */
  month: string;
  tasks: Task[];
  reports: TaskReport[];
  cleaners: Cleaner[];
  propertyCleaning: PropertyCleaning[];
}): PayoutRow[] {
  const rows = new Map<string, PayoutRow>();
  const report = new Map(input.reports.map((r) => [r.taskId, r]));
  for (const t of input.tasks) {
    if (t.status !== "done" || !t.assignee || t.assignee === "Ikke tildelt") continue;
    const day = isoDay(t.due);
    if (day.slice(0, 7) !== input.month) continue;
    const cleaner = input.cleaners.find((c) => c.name === t.assignee) ?? null;
    const key = cleaner?.id ?? `navn:${t.assignee}`;
    const row = rows.get(key) ?? { cleanerId: cleaner?.id ?? null, name: t.assignee, tasks: 0, minutes: 0, amount: 0, unpriced: 0, hourlyRate: cleaner?.hourlyRate ?? null, lines: [] };
    rows.set(key, row);
    const r = report.get(t.id);
    const ms = r?.startedAt && r.finishedAt ? new Date(r.finishedAt).getTime() - new Date(r.startedAt).getTime() : null;
    const minutes = ms !== null && ms >= 0 ? Math.round(ms / 60000) : null;
    const rate = input.propertyCleaning.find((p) => p.propertyId === t.propertyId)?.ratePerClean ?? null;

    let amount = 0;
    let basis: PayoutLine["basis"];
    if (cleaner?.hourlyRate != null) {
      if (minutes === null) basis = "mangler_tid";
      else {
        amount = round2((minutes / 60) * cleaner.hourlyRate);
        basis = "timer";
      }
    } else if (t.cost != null && t.cost > 0) {
      amount = round2(t.cost);
      basis = "oppgavekostnad";
    } else if (t.type === "Vask" && rate != null) {
      amount = round2(rate);
      basis = "per_vask";
    } else basis = "mangler_sats";

    row.tasks++;
    row.minutes += minutes ?? 0;
    row.amount = round2(row.amount + amount);
    if (basis === "mangler_sats" || basis === "mangler_tid") row.unpriced++;
    row.lines.push({ taskId: t.id, day, title: t.title, propertyId: t.propertyId, minutes, amount, basis });
  }
  return [...rows.values()].map((r) => ({ ...r, lines: r.lines.sort((a, b) => a.day.localeCompare(b.day)) })).sort((a, b) => a.name.localeCompare(b.name, "nb"));
}

const BASIS_LABEL: Record<PayoutLine["basis"], string> = {
  timer: "Timer",
  per_vask: "Sats per vask",
  oppgavekostnad: "Kostnad på oppgaven",
  mangler_sats: "Mangler sats",
  mangler_tid: "Mangler registrert tid",
};

/** Tekstene i CSV-filen. Standard er norsk; dashbordet sender språket til den som laster ned. */
export interface PayoutCsvLabels {
  month: string;
  cleaner: string;
  date: string;
  property: string;
  task: string;
  hours: string;
  amount: (cur: string) => string;
  basis: string;
  sumLine: (name: string, n: number) => string;
  unpriced: (n: number) => string;
  basisLabel: Record<PayoutLine["basis"], string>;
}

const NB_CSV: PayoutCsvLabels = {
  month: "Måned",
  cleaner: "Vasker",
  date: "Dato",
  property: "Eiendom",
  task: "Oppgave",
  hours: "Timer",
  amount: (cur) => `Beløp (${cur})`,
  basis: "Grunnlag",
  sumLine: (name, n) => `Sum ${name} (${n} oppgaver)`,
  unpriced: (n) => `${n} uten pris`,
  basisLabel: BASIS_LABEL,
};

const cell = (v: string | number) => {
  const s = typeof v === "number" ? String(v).replace(".", ",") : v;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV for Excel: semikolon, komma som desimaltegn og BOM, som resten av appen. */
export function payoutsCsv(rows: PayoutRow[], month: string, propertyName: (id: string) => string, labels: PayoutCsvLabels = NB_CSV, currency = "kr"): string {
  const L = labels;
  const out: (string | number)[][] = [[L.month, L.cleaner, L.date, L.property, L.task, L.hours, L.amount(currency), L.basis]];
  for (const r of rows) {
    for (const l of r.lines) out.push([month, r.name, l.day, propertyName(l.propertyId), l.title, l.minutes === null ? "" : Math.round((l.minutes / 60) * 100) / 100, l.amount, L.basisLabel[l.basis]]);
    out.push([month, r.name, "", "", L.sumLine(r.name, r.tasks), Math.round((r.minutes / 60) * 100) / 100, r.amount, r.unpriced ? L.unpriced(r.unpriced) : ""]);
  }
  return "﻿" + out.map((line) => line.map(cell).join(";")).join("\r\n") + "\r\n";
}
