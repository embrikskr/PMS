/**
 * Bygger «Trenger oppmerksomhet»-kort på oversikten fra kanallaget (dobbeltbooking) og
 * renholdet (avvik). Ren logikk, så den kan testes uten server.
 */
import type { ExtraAttention } from "./Overview";

export interface ConflictLike {
  id: string;
  propertyName: string;
  severity: "double_booking" | "possible_echo";
  overlapFrom: string;
  overlapTo: string;
  nights: number;
  a: { label: string };
  b: { label: string };
}

export interface IssueLike {
  id: string;
  text: string;
  severity: "høy" | "normal" | "lav";
  propertyName: string;
}

const MAX_CONFLICTS = 5;

function day(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  const months = ["jan.", "feb.", "mars", "april", "mai", "juni", "juli", "aug.", "sep.", "okt.", "nov.", "des."];
  return m && d ? `${d}. ${months[m - 1]}` : iso;
}

/** Ett kort per åpen konflikt (maks fem). Sikker dobbeltbooking haster, mulig ekko gjør ikke. */
export function conflictAttention(conflicts: ConflictLike[]): ExtraAttention[] {
  return conflicts.slice(0, MAX_CONFLICTS).map((c) => {
    const double = c.severity === "double_booking";
    return {
      id: `conflict:${c.id}`,
      kind: "conflict",
      urgent: double,
      title: `${double ? "Mulig dobbeltbooking" : "Samme datoer i to kalendere"}: ${c.propertyName}`,
      detail: `${day(c.overlapFrom)} til ${day(c.overlapTo)} (${c.nights} ${c.nights === 1 ? "natt" : "netter"}). ${c.a.label} og ${c.b.label}.`,
      href: "/app/kanaler",
      cta: "Se konflikt",
    };
  });
}

/** Ett samlet kort for åpne avvik. Haster hvis minst ett er merket høy. */
export function issueAttention(issues: IssueLike[]): ExtraAttention[] {
  if (issues.length === 0) return [];
  const first = issues[0];
  const text = first.text.length > 90 ? `${first.text.slice(0, 87)}…` : first.text;
  return [
    {
      id: `issues:${issues.map((i) => i.id).join(",").slice(0, 80)}`,
      kind: "other",
      urgent: issues.some((i) => i.severity === "høy"),
      title: issues.length === 1 ? "1 åpent avvik fra renholdet" : `${issues.length} åpne avvik fra renholdet`,
      detail: `${first.propertyName ? `${first.propertyName}: ` : ""}${text}${issues.length > 1 ? ` (og ${issues.length - 1} til)` : ""}`,
      href: "/app/oppgaver?vis=avvik",
      cta: "Se avvik",
    },
  ];
}
