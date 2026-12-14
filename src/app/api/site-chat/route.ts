import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai/client";
import { generateText } from "@/lib/ai/run";
import { locales, type Locale } from "@/i18n/config";
import { cleanTurns, faqAnswer, siteChatSystem } from "@/lib/marketing/site-chat";
import { reportError } from "@/lib/observability";
import { allowRequest, clientIp } from "@/lib/server/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * POST /api/site-chat { locale, messages: [{ role, text }] } → { text, source }
 * Åpen for besøkende på nettsiden, derfor strenge grenser per IP og korte svar.
 * source: "ai" (Polaris AI svarte), "faq" (svar fra ofte stilte spørsmål) eller "none"
 * (ingen svar; klienten viser lenker til kontakt og demo).
 */
export async function POST(req: Request) {
  const ip = clientIp(req);
  if (!allowRequest(ip, { bucket: "site-chat-min", limit: 6, windowMs: 60_000 }) || !allowRequest(ip, { bucket: "site-chat-day", limit: 40, windowMs: 86_400_000 })) {
    return NextResponse.json({ error: "rate_limited", code: "rate_limited" }, { status: 429 });
  }
  let body: { locale?: unknown; messages?: unknown };
  try {
    const raw = await req.text();
    if (raw.length > 20_000) throw new Error("for stor");
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "bad_request", code: "bad_request" }, { status: 400 });
  }
  const locale: Locale = locales.includes(body.locale as Locale) ? (body.locale as Locale) : "nb";
  const turns = cleanTurns(body.messages);
  if (!turns) return NextResponse.json({ error: "bad_request", code: "bad_request" }, { status: 400 });
  const question = turns[turns.length - 1].text;

  if (isAiConfigured()) {
    try {
      const text = await generateText({
        task: "sitechat",
        caller: null,
        system: siteChatSystem(locale),
        messages: turns.map((t) => ({ role: t.role, content: t.text })),
        maxTokens: 400,
        signal: req.signal,
      });
      if (text) return NextResponse.json({ text, source: "ai" }, { headers: { "Cache-Control": "no-store" } });
    } catch (err) {
      void reportError(err, { area: "ai", step: "site_chat" });
    }
  }
  const faq = faqAnswer(question, locale);
  return NextResponse.json({ text: faq ?? "", source: faq ? "faq" : "none" }, { headers: { "Cache-Control": "no-store" } });
}
