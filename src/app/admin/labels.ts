import type { LeadKind } from "@/lib/leads/validate";
import type { LeadStatus } from "@/lib/leads/store";

export const KIND_LABEL: Record<LeadKind, string> = {
  tilgang: "Bli kunde",
  tilbud: "Tilbud",
  demo: "Demo",
  kontakt: "Kontakt",
  partner: "Partner",
};

export const LEAD_STATUS: Record<LeadStatus, { label: string; tone: "amber" | "blue" | "green" | "neutral" | "red" }> = {
  new: { label: "Ny", tone: "amber" },
  contacted: { label: "Kontaktet", tone: "blue" },
  handled: { label: "Kontaktet", tone: "blue" },
  won: { label: "Ble kunde", tone: "green" },
  lost: { label: "Ikke aktuell", tone: "neutral" },
  spam: { label: "Spam", tone: "red" },
};

export const SUB_STATUS: Record<string, { label: string; tone: "green" | "amber" | "red" | "neutral" | "blue" }> = {
  active: { label: "Betaler", tone: "green" },
  trialing: { label: "Prøveperiode", tone: "blue" },
  past_due: { label: "Betaling feilet", tone: "red" },
  unpaid: { label: "Ubetalt", tone: "red" },
  canceled: { label: "Avsluttet", tone: "neutral" },
  incomplete: { label: "Ikke fullført", tone: "amber" },
  incomplete_expired: { label: "Ikke fullført", tone: "neutral" },
  paused: { label: "Pauset", tone: "neutral" },
};

export const COUNTRY: Record<string, string> = { NO: "Norge", SE: "Sverige", DK: "Danmark", FI: "Finland" };

export function dateShort(iso: string | null): string {
  if (!iso) return "–";
  return new Date(iso).toLocaleDateString("nb-NO", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Oslo" });
}

export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString("nb-NO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Oslo" });
}

/** «i dag», «i går», «for 5 dager siden», eller dato. */
export function ago(iso: string | null): string {
  if (!iso) return "Aldri";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  if (days <= 0) return "I dag";
  if (days === 1) return "I går";
  if (days < 30) return `For ${days} dager siden`;
  return dateShort(iso);
}
