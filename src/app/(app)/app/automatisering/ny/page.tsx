import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAutomationService } from "@/lib/automations/service";
import { localizePreset, PRESETS } from "@/lib/automations/presets";
import type { AutomationInput } from "@/lib/automations/types";
import { getLocale } from "@/i18n/server";
import { automationsText } from "@/i18n/messages/app/automations";
import { Builder } from "../Builder";

export async function generateMetadata(): Promise<Metadata> {
  return { title: automationsText[await getLocale()].titleNew };
}

/** Tom automatisering med hilsen og signatur på dashbordets språk. */
const blank = (greeting: string, signoff: string): AutomationInput => ({
  name: "",
  enabled: true,
  trigger: { type: "check_in", offsetDays: -1, at: "18:00" },
  conditions: [],
  actions: [{ type: "send_message", medium: "channel", aiPersonalize: true, body: `${greeting}\n\n\n\n${signoff}` }],
  propertyIds: null,
});

export default async function NewAutomationPage({ searchParams }: { searchParams: Promise<{ mal?: string; fra?: string; kilde?: string }> }) {
  const sp = await searchParams;
  const svc = await getAutomationService();
  if (!svc) redirect("/logg-inn");
  if (!svc.canEdit) redirect("/app/automatisering");
  const [ctx, templates] = await Promise.all([svc.loadContext(new Date()), svc.store.listTemplates()]);
  const locale = await getLocale();
  const t = automationsText[locale];
  // Oppskriften opprettes på dashbordets språk. Etterpå er teksten vertens egen.
  const found = sp.mal ? PRESETS.find((p) => p.preset === sp.mal) : undefined;
  const preset = found ? localizePreset(found, locale) : undefined;
  let initial: AutomationInput = blank(t.greeting, t.signoff);
  if (preset) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { blurb, enabledByDefault, ...rest } = preset;
    initial = { ...rest, enabled: true };
  }
  return (
    <Builder
      initial={initial}
      fromText={sp.fra === "tekst" ? (sp.kilde === "ai" ? "ai" : "regler") : null}
      properties={ctx.properties.map((p) => ({ id: p.id, name: p.name }))}
      templates={templates}
      isNew
    />
  );
}
