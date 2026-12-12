"use client";
import { useMemo } from "react";
import { Bell, ClipboardCheck, Mail, MessageSquare, Smartphone, Tag } from "lucide-react";
import { useAppT } from "@/components/app/AppI18n";
import type { Locale } from "@/i18n/config";
import { automationsText, type AutomationsText } from "@/i18n/messages/app/automations";
import { getCurrency, getNumberLocale } from "@/lib/app/format";
import { useData } from "@/lib/app/store";
import type { Action, Trigger } from "@/lib/automations/types";

/** Triggerne i den rekkefølgen de vises i byggeren. Navnene ligger i tekstfilen (trigger.labels). */
export const TRIGGER_OPTIONS: { value: Trigger["type"]; group: "time" | "event" }[] = [
  { value: "check_in", group: "time" },
  { value: "check_out", group: "time" },
  { value: "booking_created", group: "event" },
  { value: "inquiry_received", group: "event" },
  { value: "booking_cancelled", group: "event" },
  { value: "message_received", group: "event" },
  { value: "task_completed", group: "event" },
];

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

/** Mottakeren slik den vises: kjente roller oversettes, navngitte personer vises som de er. */
export function recipientLabel(t: AutomationsText, key: string): string {
  const known = t.recipients as Record<string, string>;
  return Object.hasOwn(known, key) ? known[key] : key;
}

export function describeAction(a: Action, t: AutomationsText): string {
  switch (a.type) {
    case "send_message":
      return t.action.message(!!a.requireApproval, a.medium, !!a.aiPersonalize);
    case "create_task":
      return t.action.task(t.taskKinds[a.taskType], a.assignee ? recipientLabel(t, a.assignee) : null);
    case "notify":
      return t.action.notify(recipientLabel(t, a.to), a.via);
    case "add_tag":
      return t.action.tag(a.target === "guest", a.tag);
  }
}

/** Valutasymbolet slik det skrives på dashbordets språk (kr, €). */
function currencySymbol(): string {
  try {
    const part = new Intl.NumberFormat(getNumberLocale(), { style: "currency", currency: getCurrency() }).formatToParts(0).find((p) => p.type === "currency");
    return part?.value ?? getCurrency();
  } catch {
    return getCurrency();
  }
}

/**
 * Tekster og formatering for automatiseringssidene: dashbordets språk, og klokkeslett i
 * organisasjonens tidssone (Europe/Oslo når den ikke er satt).
 */
export function useAuto() {
  const { locale } = useAppT();
  const { org } = useData();
  const timeZone = org.timezone || "Europe/Oslo";
  return useMemo(() => {
    const t = automationsText[locale];
    const intl = getNumberLocale();
    const fmt = (opts: Intl.DateTimeFormatOptions) => {
      try {
        return new Intl.DateTimeFormat(intl, { ...opts, timeZone });
      } catch {
        // Ukjent tidssone i innstillingene: bruk Oslo heller enn å krasje siden.
        return new Intl.DateTimeFormat(intl, { ...opts, timeZone: "Europe/Oslo" });
      }
    };
    const dateTime = fmt({ weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    const day = fmt({ weekday: "long", day: "numeric", month: "long" });
    const time = fmt({ hour: "2-digit", minute: "2-digit" });
    const rtf = new Intl.RelativeTimeFormat(intl, { numeric: "auto" });
    return {
      t,
      locale: locale as Locale,
      currency: currencySymbol(),
      describeAction: (a: Action) => describeAction(a, t),
      fmtDateTime: (iso: string) => dateTime.format(new Date(iso)),
      fmtDay: (iso: string) => day.format(new Date(iso)),
      fmtTime: (iso: string) => time.format(new Date(iso)),
      fmtRelative: (iso: string) => {
        const diff = new Date(iso).getTime() - Date.now();
        const abs = Math.abs(diff);
        if (abs < 3_600_000) return rtf.format(Math.round(diff / 60_000), "minute");
        if (abs < 86_400_000) return rtf.format(Math.round(diff / 3_600_000), "hour");
        return rtf.format(Math.round(diff / 86_400_000), "day");
      },
    };
  }, [locale, timeZone]);
}
