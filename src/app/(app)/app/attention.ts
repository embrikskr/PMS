/**
 * Bygger «Trenger oppmerksomhet»-kort på oversikten fra kanallaget (dobbeltbooking og
 * kalendersynk som feiler) og renholdet (avvik). Ren logikk, så den kan testes uten server.
 */
import { htmlLang, type Locale } from "@/i18n/config";
import { channelsText, conflictStayLabel, type ConflictOrigin } from "@/i18n/messages/app/channels";
import { shellText } from "@/i18n/messages/app/shell";
import type { ExtraAttention } from "./Overview";

export interface ConflictLike {
  id: string;
  propertyName: string;
  severity: "double_booking" | "possible_echo";
  overlapFrom: string;
  overlapTo: string;
  nights: number;
  a: StayLike;
  b: StayLike;
}

/** Et opphold i en konflikt. `label` er norsk: med `origin` lages teksten på valgt språk. */
interface StayLike {
  label: string;
  channel?: string;
  origin?: ConflictOrigin;
}

function stayLabel(s: StayLike, locale: Locale): string {
  return s.origin && s.channel ? conflictStayLabel(channelsText[locale], { channel: s.channel, origin: s.origin }) : s.label;
}

export interface IssueLike {
  id: string;
  text: string;
  severity: "høy" | "normal" | "lav";
  propertyName: string;
}

/** Det vi trenger fra en kanalkobling (ChannelConnection i kanallaget). */
export interface ConnectionLike {
  id: string;
  enabled: boolean;
  channel: string;
  lastError?: string | null;
  consecutiveFailures?: number;
}

const MAX_CONFLICTS = 5;
/** Samme terskel som e-postvarselet i kanallaget (FAILURE_ALERT_AFTER): én enkelt glipp er ikke et varsel. */
export const SYNC_FAILURES_BEFORE_ATTENTION = 3;

/** «24. des.» på valgt språk. Datoen er en ren kalenderdato, så den leses som UTC. */
function day(iso: string, locale: Locale): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : htmlLang[locale], { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** Ett kort per åpen konflikt (maks fem). Sikker dobbeltbooking haster, mulig ekko gjør ikke. */
export function conflictAttention(conflicts: ConflictLike[], locale: Locale = "nb"): ExtraAttention[] {
  const t = shellText[locale].overview;
  return conflicts.slice(0, MAX_CONFLICTS).map((c) => {
    const double = c.severity === "double_booking";
    return {
      id: `conflict:${c.id}`,
      kind: "conflict",
      urgent: double,
      title: t.conflictTitle(double, c.propertyName),
      detail: t.conflictDetail(day(c.overlapFrom, locale), day(c.overlapTo, locale), c.nights, stayLabel(c.a, locale), stayLabel(c.b, locale)),
      href: "/app/kanaler",
      cta: t.conflictCta,
    };
  });
}

/** Ett samlet kort for åpne avvik. Haster hvis minst ett er merket høy. */
export function issueAttention(issues: IssueLike[], locale: Locale = "nb"): ExtraAttention[] {
  if (issues.length === 0) return [];
  const t = shellText[locale].overview;
  const first = issues[0];
  const text = first.text.length > 90 ? `${first.text.slice(0, 87)}…` : first.text;
  return [
    {
      id: `issues:${issues.map((i) => i.id).join(",").slice(0, 80)}`,
      kind: "other",
      urgent: issues.some((i) => i.severity === "høy"),
      title: t.issuesTitle(issues.length),
      detail: `${first.propertyName ? `${first.propertyName}: ` : ""}${text}${issues.length > 1 ? t.issuesMore(issues.length - 1) : ""}`,
      href: "/app/oppgaver?vis=avvik",
      cta: t.issuesCta,
    },
  ];
}

/**
 * Ett samlet kort når aktive kalendere har feilet flere ganger på rad. Forsvinner av seg selv
 * når synken går igjen (kanallaget nullstiller telleren ved vellykket synk).
 */
export function syncAttention(connections: ConnectionLike[], channelLabel: (channel: string) => string, locale: Locale = "nb"): ExtraAttention[] {
  const failing = connections.filter((c) => c.enabled && c.lastError && (c.consecutiveFailures ?? 0) >= SYNC_FAILURES_BEFORE_ATTENTION);
  if (failing.length === 0) return [];
  const t = shellText[locale].overview;
  const channels = [...new Set(failing.map((c) => channelLabel(c.channel)))];
  return [
    {
      id: `sync:${failing.map((c) => c.id).join(",").slice(0, 80)}`,
      kind: "sync",
      urgent: false,
      title: t.syncTitle(failing.length),
      detail: t.syncDetail(channels.join(", ")),
      href: "/app/kanaler",
      cta: t.syncCta,
    },
  ];
}
