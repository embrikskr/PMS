import { NextResponse } from "next/server";
import { AiNotConfiguredError, AiQuotaError } from "@/lib/ai/client";
import { reportError } from "@/lib/observability";
import { rateLimited } from "@/lib/server/rate-limit";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cleanTurns, localAnswer } from "@/lib/guidebook/chat";
import { peekGuideSource } from "@/lib/guidebook/service";
import { applyTranslation, contentLanguage } from "@/lib/guidebook/translate";
import { isGuestLang } from "@/lib/guest-lang";

export const runtime = "nodejs";

/**
 * «Spør guiden»: gjesten spør, svaret hentes bare fra guiden. Det verten må svare på, sendes videre
 * (handoff). Uten AI finner vi den seksjonen som passer best. Offentlig rute, så den er strengt begrenset.
 */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const limited = rateLimited(req, { bucket: "guide-chat", limit: 12, windowMs: 60_000 });
  if (limited) return limited;
  const { token } = await params;
  const body = (await req.json().catch(() => null)) as { turns?: unknown; lang?: string } | null;
  const turns = cleanTurns(body?.turns);
  const last = turns.at(-1);
  if (!last || last.role !== "guest") return NextResponse.json({ error: "Mangler spørsmål" }, { status: 400 });
  const src = await peekGuideSource(token);
  if (!src) return NextResponse.json({ error: "Fant ikke guiden" }, { status: 404 });
  const lang = isGuestLang(body?.lang) ? body.lang : src.guide.language;
  const shown = contentLanguage(lang, src.guide.language, src.translations);
  const guide = applyTranslation(src.guide, src.translations[shown], shown);

  try {
    const { clientIp, demoCaller, systemCaller } = await import("@/lib/ai/auth");
    let caller = null;
    if (!isSupabaseConfigured) caller = demoCaller(clientIp(req));
    else if (src.orgId && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const { createAdminClient } = await import("@/lib/supabase/server");
      caller = systemCaller(createAdminClient() as never, src.orgId);
    }
    if (!caller) throw new AiNotConfiguredError();
    const { askGuide } = await import("@/lib/guidebook/ai");
    const out = await askGuide(guide, turns, lang, caller, req.signal);
    return NextResponse.json({ answer: out.answer, handoff: out.handoff, sectionId: out.sectionId || null, source: "ai" });
  } catch (e) {
    if (!(e instanceof AiNotConfiguredError) && !(e instanceof AiQuotaError)) await reportError(e, { area: "guide", step: "chat" });
    const hit = localAnswer(last.text, guide);
    return NextResponse.json(hit ? { answer: hit.text, handoff: true, sectionId: hit.sectionId, title: hit.title, source: "local" } : { answer: null, handoff: true, sectionId: null, source: "local" });
  }
}
