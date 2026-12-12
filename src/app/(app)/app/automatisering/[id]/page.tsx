import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getAutomationService } from "@/lib/automations/service";
import { getLocale } from "@/i18n/server";
import { automationsText } from "@/i18n/messages/app/automations";
import { Builder } from "../Builder";

export async function generateMetadata(): Promise<Metadata> {
  return { title: automationsText[await getLocale()].titleEdit };
}

export default async function EditAutomationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const svc = await getAutomationService();
  if (!svc) redirect("/logg-inn");
  const automation = await svc.store.getAutomation(id);
  if (!automation) notFound();
  const [ctx, templates, runs] = await Promise.all([svc.loadContext(new Date()), svc.store.listTemplates(), svc.store.listRuns({ automationId: id, limit: 20 })]);
  return (
    <Builder
      initial={{
        id: automation.id,
        name: automation.name,
        description: automation.description,
        enabled: automation.enabled,
        preset: automation.preset,
        trigger: automation.trigger,
        conditions: automation.conditions,
        actions: automation.actions,
        propertyIds: automation.propertyIds,
      }}
      properties={ctx.properties.map((p) => ({ id: p.id, name: p.name }))}
      templates={templates}
      runs={runs}
      readOnly={!svc.canEdit}
      stats={{ runCount: automation.runCount, lastRunAt: automation.lastRunAt ?? null }}
    />
  );
}
