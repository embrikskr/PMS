/** AI-tilpasning av automatiske meldinger (oversett til gjestens språk, behold fakta). */
import { isAiConfigured } from "@/lib/ai";
import { generateText } from "@/lib/ai/run";
import type { PlannedRun } from "./types";

const LANG: Record<string, string> = { nb: "norsk bokmål", no: "norsk bokmål", nn: "nynorsk", sv: "svensk", da: "dansk", en: "engelsk", de: "tysk", fr: "fransk", nl: "nederlandsk", es: "spansk", it: "italiensk", pl: "polsk" };

export async function personalizeWithAi(text: string, run: PlannedRun, orgId: string | null): Promise<string> {
  if (!isAiConfigured()) return text;
  const lang = run.guest?.language ?? "nb";
  try {
    const out = await generateText({
      task: "automation_personalize",
      caller: { userId: "automation", orgId },
      effort: "low",
      maxTokens: 1500,
      system:
        "Du skriver om en automatisk melding fra en utleievert til en gjest. Behold all faktainformasjon (tider, koder, lenker, beløp, navn) nøyaktig. " +
        "Gjør teksten varm og naturlig, ikke lengre enn originalen. Ikke legg til nye løfter, priser eller fakta. Svar bare med selve meldingen.",
      messages: [{ role: "user", content: `Skriv på ${LANG[lang] ?? lang}.\n\nMelding:\n${text}` }],
    });
    return out.trim() || text;
  } catch {
    return text;
  }
}
