import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAutomationService } from "@/lib/automations/service";
import { planUpcoming } from "@/lib/automations/engine";
import { localizePreset, PRESETS } from "@/lib/automations/presets";
import { describeTrigger } from "@/lib/automations/schedule";
import { getLocale } from "@/i18n/server";
import { automationsText } from "@/i18n/messages/app/automations";
import { AutomationsView, type UpcomingItem } from "./AutomationsView";

export async function generateMetadata(): Promise<Metadata> {
  return { title: automationsText[await getLocale()].title };
}

export default async function AutomationPage() {
  const svc = await getAutomationService();
  if (!svc) redirect("/logg-inn");
  const now = new Date();
  const locale = await getLocale();
  const [automations, runs, templates, notifications, ctx] = await Promise.all([
    svc.store.listAutomations(),
    svc.store.listRuns({ limit: 80 }),
    svc.store.listTemplates(),
    svc.store.listNotifications(10),
    svc.loadContext(now),
  ]);
  const upcoming: UpcomingItem[] = planUpcoming(automations, ctx, { now, days: 7 })
    .slice(0, 60)
    .map((r) => ({
      automationId: r.automation.id,
      name: r.automation.name,
      dueAt: r.dueAt.toISOString(),
      trigger: describeTrigger(r.automation.trigger, locale),
      bookingCode: r.booking?.code,
      guestName: r.guest ? [r.guest.firstName, r.guest.lastName].filter(Boolean).join(" ") : undefined,
      propertyName: r.property?.name,
      actions: r.automation.actions,
    }));
  const usedPresets = new Set(automations.map((a) => a.preset).filter(Boolean));
  const presets = PRESETS.filter((p) => !usedPresets.has(p.preset))
    .map((p) => localizePreset(p, locale))
    .map((p) => ({ preset: p.preset, name: p.name, blurb: p.blurb, trigger: describeTrigger(p.trigger, locale), actions: p.actions }));

  return (
    <AutomationsView
      mode={svc.mode}
      canEdit={svc.canEdit}
      automations={automations.map((a) => ({ ...a, triggerLabel: describeTrigger(a.trigger, locale) }))}
      runs={runs}
      upcoming={upcoming}
      templates={templates}
      notifications={notifications}
      presets={presets}
    />
  );
}
