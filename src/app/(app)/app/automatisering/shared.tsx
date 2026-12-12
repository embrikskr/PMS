"use client";
import { Bell, ClipboardCheck, Mail, MessageSquare, Smartphone, Tag } from "lucide-react";
import type { Action, Trigger } from "@/lib/automations/types";

export const TRIGGER_OPTIONS: { value: Trigger["type"]; label: string; group: "Tid" | "Hendelse" }[] = [
  { value: "check_in", label: "Rundt innsjekk", group: "Tid" },
  { value: "check_out", label: "Rundt utsjekk", group: "Tid" },
  { value: "booking_created", label: "Ny booking", group: "Hendelse" },
  { value: "inquiry_received", label: "Ny forespørsel", group: "Hendelse" },
  { value: "booking_cancelled", label: "Booking avbestilt", group: "Hendelse" },
  { value: "message_received", label: "Gjest sender melding", group: "Hendelse" },
  { value: "task_completed", label: "Oppgave fullført", group: "Hendelse" },
];

export const MEDIUM_LABEL = { channel: "i kanalen", email: "på e-post", sms: "på SMS" } as const;
export const TASK_LABEL = {
  cleaning: "Vask",
  maintenance: "Vedlikehold",
  inspection: "Inspeksjon",
  check_in: "Innsjekk",
  check_out: "Utsjekk",
  laundry: "Tøyvask",
  restock: "Påfyll",
  other: "Annet",
} as const;
export const RECIPIENT_LABEL: Record<string, string> = {
  owner: "eier/admin",
  manager: "driftsleder",
  cleaner: "renholder",
  property_cleaner: "fast renholder",
  property_owner: "eiendomseier",
};

export function actionIcon(a: Pick<Action, "type"> & Partial<{ medium: string }>, className = "h-4 w-4") {
  switch (a.type) {
    case "send_message":
      return a.medium === "sms" ? <Smartphone className={className} /> : a.medium === "email" ? <Mail className={className} /> : <MessageSquare className={className} />;
    case "create_task":
      return <ClipboardCheck className={className} />;
    case "notify":
      return <Bell className={className} />;
    case "add_tag":
      return <Tag className={className} />;
  }
}

export function describeAction(a: Action): string {
  switch (a.type) {
    case "send_message":
      return `${a.requireApproval ? "Utkast til melding" : "Send melding"} ${MEDIUM_LABEL[a.medium]}${a.aiPersonalize ? " (AI-tilpasset)" : ""}`;
    case "create_task":
      return `Oppgave: ${TASK_LABEL[a.taskType]}${a.assignee ? ` → ${RECIPIENT_LABEL[a.assignee] ?? a.assignee}` : ""}`;
    case "notify":
      return `Varsle ${RECIPIENT_LABEL[a.to] ?? a.to}${a.via !== "app" ? ` på ${a.via === "sms" ? "SMS" : "e-post"}` : ""}`;
    case "add_tag":
      return `Merk ${a.target === "guest" ? "gjest" : "booking"} «${a.tag}»`;
  }
}

export function fmtDateTime(iso: string) {
  return new Intl.DateTimeFormat("nb-NO", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Oslo" }).format(new Date(iso));
}

export function fmtRelative(iso: string) {
  const diff = new Date(iso).getTime() - Date.now();
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat("nb", { numeric: "auto" });
  if (abs < 3_600_000) return rtf.format(Math.round(diff / 60_000), "minute");
  if (abs < 86_400_000) return rtf.format(Math.round(diff / 3_600_000), "hour");
  return rtf.format(Math.round(diff / 86_400_000), "day");
}
