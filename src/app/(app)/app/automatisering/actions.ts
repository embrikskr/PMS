"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getAiCaller } from "@/lib/ai/auth";
import { isAiConfigured } from "@/lib/ai";
import { generateStructured } from "@/lib/ai/run";
import { executeRun, planUpcoming } from "@/lib/automations/engine";
import { newId } from "@/lib/automations/memory-store";
import { AiDraftSchema, draftFromText, inputFromAiDraft } from "@/lib/automations/natural";
import { getAutomationService, runDueForService } from "@/lib/automations/service";
import type { Automation, AutomationInput } from "@/lib/automations/types";
import { AutomationInputSchema } from "@/lib/automations/validate";
import { VARIABLES } from "@/lib/automations/variables";

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

async function svcOrThrow(edit = false) {
  const svc = await getAutomationService();
  if (!svc) throw new Error("Du må være logget inn.");
  if (edit && !svc.canEdit) throw new Error("Bare eier, admin og leder kan endre automasjoner.");
  return svc;
}

function err(e: unknown): { ok: false; error: string } {
  return { ok: false, error: e instanceof Error ? e.message : String(e) };
}

export async function saveAutomationAction(input: AutomationInput): Promise<Result<{ id: string }>> {
  try {
    const parsed = AutomationInputSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Ugyldig automasjon" };
    if (parsed.data.enabled && parsed.data.actions.some((a) => a.type === "send_message" && /\[Skriv [^\]]*\]/.test(a.body))) {
      return { ok: false, error: "Fyll inn meldingsteksten (erstatt «[Skriv … her]») før du slår på automatiseringen." };
    }
    const svc = await svcOrThrow(true);
    const saved = await svc.store.saveAutomation(parsed.data as AutomationInput);
    revalidatePath("/app/automatisering");
    return { ok: true, data: { id: saved.id } };
  } catch (e) {
    return err(e);
  }
}

export async function toggleAutomationAction(id: string, enabled: boolean): Promise<Result> {
  try {
    const svc = await svcOrThrow(true);
    await svc.store.setEnabled(id, enabled);
    revalidatePath("/app/automatisering");
    return { ok: true, data: undefined };
  } catch (e) {
    return err(e);
  }
}

export async function deleteAutomationAction(id: string): Promise<Result> {
  try {
    const svc = await svcOrThrow(true);
    await svc.store.deleteAutomation(id);
    revalidatePath("/app/automatisering");
    return { ok: true, data: undefined };
  } catch (e) {
    return err(e);
  }
}

export interface PreviewMatch {
  dueAt: string;
  bookingCode?: string;
  guestName?: string;
  propertyName?: string;
  results: { type: string; ok: boolean; detail: string }[];
}

/** Hvilke bookinger automasjonen vil treffe de neste 30 dagene, med ferdig utfylt tekst for de første. */
export async function previewAutomationAction(input: AutomationInput): Promise<Result<{ total: number; matches: PreviewMatch[] }>> {
  try {
    const parsed = AutomationInputSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Ugyldig automasjon" };
    const svc = await svcOrThrow();
    const now = new Date();
    const ctx = await svc.loadContext(now);
    const a: Automation = {
      ...(parsed.data as AutomationInput),
      id: input.id ?? "preview",
      enabled: true,
      activeSince: new Date(0).toISOString(),
      runCount: 0,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    // Hendelser (ny booking osv.) har allerede skjedd; vis de siste 30 dagene i stedet.
    const eventBased = !["check_in", "check_out"].includes(a.trigger.type);
    const from = eventBased ? new Date(now.getTime() - 30 * 86_400_000) : now;
    const upcoming = planUpcoming([a], ctx, { now: from, days: 30 }).filter((r) => (eventBased ? r.dueAt <= now : true));
    const ordered = eventBased ? upcoming.reverse() : upcoming;
    const matches: PreviewMatch[] = [];
    for (const run of ordered.slice(0, 5)) {
      const r = await executeRun(run, ctx, svc.sink, { now, dryRun: true, newId: () => newId() });
      matches.push({
        dueAt: run.dueAt.toISOString(),
        bookingCode: run.booking?.code,
        guestName: run.guest ? [run.guest.firstName, run.guest.lastName].filter(Boolean).join(" ") : undefined,
        propertyName: run.property?.name,
        results: r.results.map(({ type, ok, detail }) => ({ type, ok, detail })),
      });
    }
    return { ok: true, data: { total: ordered.length, matches } };
  } catch (e) {
    return err(e);
  }
}

/** Kjør det som har forfalt nå (samme som cron, for denne organisasjonen). */
export async function runNowAction(): Promise<Result<{ executed: number; failed: number; skipped: number }>> {
  try {
    const svc = await svcOrThrow(true);
    const r = await runDueForService(svc, new Date());
    revalidatePath("/app/automatisering");
    return { ok: true, data: { executed: r.executed, failed: r.failed, skipped: r.skipped } };
  } catch (e) {
    return err(e);
  }
}

export async function draftFromTextAction(text: string): Promise<Result<{ draft: AutomationInput; source: "ai" | "regler" }>> {
  const prompt = text.trim().slice(0, 1000);
  if (prompt.length < 5) return { ok: false, error: "Beskriv hva som skal skje, f.eks. «Send veibeskrivelse 2 dager før innsjekk»." };
  try {
    await svcOrThrow();
    if (isAiConfigured()) {
      try {
        const vars = VARIABLES.map((v) => `{{${v.key}}} (${v.label})`).join(", ");
        const out = await generateStructured({
          task: "automation_draft",
          // Innlogget bruker og organisasjon, så kallet måles og teller mot kvoten.
          caller: await getAiCaller(new Request("http://internal/app/automatisering", { headers: await headers() })),
          effort: "low",
          maxTokens: 2000,
          schema: AiDraftSchema,
          system:
            "Du lager automasjoner for et utleiesystem (korttidsutleie av hytter og leiligheter i Norden). " +
            "Gjør brukerens beskrivelse om til én automasjon: trigger, betingelser og handlinger. Skriv meldinger på norsk bokmål, varme og korte. " +
            `Bruk bare disse variablene i tekst: ${vars}. Ikke finn på priser, koder eller fakta som ikke står i beskrivelsen.`,
          messages: [{ role: "user", content: prompt }],
        });
        return { ok: true, data: { draft: inputFromAiDraft(out, prompt), source: "ai" } };
      } catch {
        /* faller tilbake til regler */
      }
    }
    return { ok: true, data: { draft: draftFromText(prompt), source: "regler" } };
  } catch (e) {
    return err(e);
  }
}

export async function saveTemplateAction(t: { id?: string; name: string; subject?: string | null; body: string; language?: string }): Promise<Result<{ id: string }>> {
  try {
    if (!t.name.trim() || !t.body.trim()) return { ok: false, error: "Malen trenger navn og tekst." };
    const svc = await svcOrThrow(true);
    const saved = await svc.store.saveTemplate({ id: t.id, name: t.name.trim(), subject: t.subject ?? null, body: t.body, language: t.language ?? "nb" });
    revalidatePath("/app/automatisering");
    return { ok: true, data: { id: saved.id } };
  } catch (e) {
    return err(e);
  }
}

export async function deleteTemplateAction(id: string): Promise<Result> {
  try {
    const svc = await svcOrThrow(true);
    await svc.store.deleteTemplate(id);
    revalidatePath("/app/automatisering");
    return { ok: true, data: undefined };
  } catch (e) {
    return err(e);
  }
}
