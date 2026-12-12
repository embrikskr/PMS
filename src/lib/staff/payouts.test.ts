import { describe, expect, it } from "vitest";
import type { Task } from "@/lib/app/types";
import { computePayouts, payoutsCsv } from "./payouts";
import type { Cleaner, PropertyCleaning, TaskReport } from "./store";

const cleaner = (id: string, name: string, hourlyRate: number | null): Cleaner => ({ id, organizationId: "o", name, email: "", phone: "", language: "nb", active: true, notify: true, tokenHash: null, tokenCreatedAt: null, tokenLastUsedAt: null, hourlyRate, createdAt: "" });
const task = (id: string, assignee: string, day: number, over: Partial<Task> = {}): Task => ({ id, title: `Vask ${id}`, type: "Vask", propertyId: "p1", assignee, due: new Date(2026, 11, day), status: "done", priority: "normal", checklist: [], ...over });
const report = (taskId: string, minutes: number): TaskReport => ({ taskId, organizationId: "o", startedAt: "2026-12-05T10:00:00.000Z", finishedAt: new Date(Date.parse("2026-12-05T10:00:00.000Z") + minutes * 60000).toISOString(), cleanerId: null, cleanerName: null });
const rates: PropertyCleaning[] = [
  { propertyId: "p1", organizationId: "o", cleanerId: null, ratePerClean: 900, cleanerNote: "", doorCode: "" },
  { propertyId: "p2", organizationId: "o", cleanerId: null, ratePerClean: null, cleanerNote: "", doorCode: "" },
];

describe("utbetaling til vaskere", () => {
  const cleaners = [cleaner("c1", "Kari", null), cleaner("c2", "Piotr", 280)];
  const tasks: Task[] = [
    task("a", "Kari", 3),
    task("b", "Kari", 10),
    task("c", "Kari", 12, { propertyId: "p2" }), // eiendom uten sats
    task("d", "Kari", 14, { type: "Vedlikehold", cost: 450 }), // egen kostnad på oppgaven
    task("e", "Kari", 15, { status: "doing" }), // ikke ferdig
    task("f", "Kari", 2, { due: new Date(2026, 10, 30) }), // forrige måned
    task("g", "Piotr", 5),
    task("h", "Piotr", 6), // mangler registrert tid
    task("i", "Ikke tildelt", 7),
    task("j", "Ukjent AS", 8),
  ];
  const reports = [report("a", 120), report("g", 150)];
  const rows = computePayouts({ month: "2026-12", tasks, reports, cleaners, propertyCleaning: rates });

  it("sats per vask, kostnad på oppgaven og manglende sats", () => {
    const kari = rows.find((r) => r.name === "Kari")!;
    expect(kari.tasks).toBe(4);
    expect(kari.amount).toBe(900 + 900 + 450);
    expect(kari.unpriced).toBe(1);
    expect(kari.minutes).toBe(120);
    expect(kari.lines.map((l) => l.basis)).toEqual(["per_vask", "per_vask", "mangler_sats", "oppgavekostnad"]);
  });

  it("timesats ganger registrert tid, og manglende tid flagges", () => {
    const piotr = rows.find((r) => r.name === "Piotr")!;
    expect(piotr.tasks).toBe(2);
    expect(piotr.amount).toBe(700); // 2,5 t × 280
    expect(piotr.unpriced).toBe(1);
  });

  it("tar med navn som ikke står i vaskerlisten, men aldri «Ikke tildelt»", () => {
    expect(rows.map((r) => r.name)).toEqual(["Kari", "Piotr", "Ukjent AS"]);
    expect(rows.find((r) => r.name === "Ukjent AS")!.cleanerId).toBeNull();
  });

  it("CSV: BOM, semikolon og komma som desimaltegn", () => {
    const csv = payoutsCsv(rows, "2026-12", (id) => (id === "p1" ? "Fjord;hytta" : "Annen"));
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const lines = csv.slice(1).trim().split("\r\n");
    expect(lines[0]).toBe("Måned;Vasker;Dato;Eiendom;Oppgave;Timer;Beløp (kr);Grunnlag");
    expect(lines[1]).toBe('2026-12;Kari;2026-12-03;"Fjord;hytta";Vask a;2;900;Sats per vask');
    expect(lines.find((l) => l.includes("Vask g"))).toContain(";2,5;700;Timer");
    expect(lines.find((l) => l.includes("Sum Piotr"))).toContain("1 uten pris");
  });
});
