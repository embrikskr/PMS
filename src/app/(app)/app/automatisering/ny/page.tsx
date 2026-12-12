import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAutomationService } from "@/lib/automations/service";
import { PRESETS } from "@/lib/automations/presets";
import type { AutomationInput } from "@/lib/automations/types";
import { Builder } from "../Builder";

export const metadata: Metadata = { title: "Ny automatisering" };

const BLANK: AutomationInput = {
  name: "",
  enabled: true,
  trigger: { type: "check_in", offsetDays: -1, at: "18:00" },
  conditions: [],
  actions: [{ type: "send_message", medium: "channel", aiPersonalize: true, body: "Hei {{guest.first_name}}!\n\n\n\nHilsen {{host.name}}" }],
  propertyIds: null,
};

export default async function NewAutomationPage({ searchParams }: { searchParams: Promise<{ mal?: string; fra?: string; kilde?: string }> }) {
  const sp = await searchParams;
  const svc = await getAutomationService();
  if (!svc) redirect("/logg-inn");
  if (!svc.canEdit) redirect("/app/automatisering");
  const [ctx, templates] = await Promise.all([svc.loadContext(new Date()), svc.store.listTemplates()]);
  const preset = sp.mal ? PRESETS.find((p) => p.preset === sp.mal) : undefined;
  let initial: AutomationInput = BLANK;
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
