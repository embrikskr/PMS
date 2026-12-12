import { getAiCaller } from "@/lib/ai/auth";
import { isAiConfigured } from "@/lib/ai/client";
import { aiErrorResponse } from "@/lib/ai/http";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import { TASKS } from "@/lib/ai/tasks";
import { getRepo } from "@/lib/data";
import { getInboxAccess, unauthorized } from "@/lib/inbox/access";
import { inboxAiCache } from "@/lib/inbox/ai-cache";
import { reportError } from "@/lib/observability";
import { hasPermission } from "@/lib/auth";

export const runtime = "nodejs";

// Innboksen er for personale og oppover (ikke vaskere).
const noInboxAccess = () => Response.json({ error: "Du har ikke tilgang til innboksen.", code: "forbidden" }, { status: 403 });
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fail = (status: number, error: string, code: string, extra?: Record<string, unknown>) => Response.json({ error, code, ...extra }, { status });

/**
 * POST { conversationId, messageId, to? } → { text, cached }
 * Oversetter en innkommende melding til vertens språk (standard nb). Lagres per
 * melding (messages.translated_body), så samme melding oversettes bare én gang.
 */
export async function POST(req: Request) {
  const access = await getInboxAccess();
  if (!access) return unauthorized();
  if (!(await hasPermission("inbox.view"))) return noInboxAccess();
  const caller = await getAiCaller(req);
  if (!caller) return unauthorized();
  const body = (await req.json().catch(() => null)) as { conversationId?: unknown; messageId?: unknown; to?: unknown } | null;
  const conversationId = typeof body?.conversationId === "string" ? body.conversationId : "";
  const messageId = typeof body?.messageId === "string" ? body.messageId : "";
  const to = typeof body?.to === "string" && /^[a-z]{2}$/.test(body.to) ? body.to : "nb";
  if (!conversationId || !messageId) return fail(400, "Mangler melding.", "invalid_input");

  let text: string | null = null;
  let stored: string | null = null;
  const cacheKey = `${messageId}|${to}`;
  if (access.mode === "demo") {
    const s = await (await getRepo()).snapshot();
    const m = s.conversations.find((c) => c.id === conversationId)?.messages.find((x) => x.id === messageId);
    if (!m) return fail(404, "Fant ikke meldingen.", "not_found");
    text = m.text;
    stored = inboxAiCache().translations.get(cacheKey) ?? (to === "nb" ? (m.translated ?? null) : null);
  } else {
    const { data } = await access.db.from("messages").select("body, translated_body").eq("organization_id", access.orgId).eq("conversation_id", conversationId).eq("id", messageId).maybeSingle();
    if (!data) return fail(404, "Fant ikke meldingen.", "not_found");
    text = (data as { body: string }).body;
    // Kolonnen holder oversettelsen til vertens språk (nb).
    stored = to === "nb" ? ((data as { translated_body: string | null }).translated_body ?? null) : (inboxAiCache().translations.get(cacheKey) ?? null);
  }
  if (stored) return Response.json({ text: stored, cached: true });

  if (!isAiConfigured()) return fail(503, "AI er ikke satt opp ennå, så meldingen kan ikke oversettes.", "ai_not_configured", { demo: access.mode === "demo" });
  const limit = checkRateLimit(caller.userId);
  if (!limit.ok) return fail(429, "For mange AI-forespørsler. Prøv igjen om litt.", "rate_limited");

  try {
    const out = await TASKS.translate.run({ text: text.slice(0, 20_000), to }, { caller, signal: req.signal });
    if (access.mode === "live" && to === "nb") {
      const { error } = await access.db.from("messages").update({ translated_body: out.text }).eq("organization_id", access.orgId).eq("id", messageId);
      if (error) {
        void reportError(new Error(error.message), { area: "ai", step: "translation_store" });
        inboxAiCache().translations.set(cacheKey, out.text);
      }
    } else {
      inboxAiCache().translations.set(cacheKey, out.text);
    }
    return Response.json({ text: out.text, cached: false });
  } catch (err) {
    const res = aiErrorResponse(err, "translate");
    if (res) return res;
    void reportError(err, { area: "ai", task: "translate" });
    return fail(500, "Kunne ikke oversette meldingen.", "internal_error");
  }
}
