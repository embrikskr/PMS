import { NextResponse } from "next/server";
import { getAiCaller } from "@/lib/ai/auth";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import { jsonError, withOrg } from "@/lib/server/org-route";
import { autopilotErrorResponse } from "@/lib/autopilot/http";
import { replyToConversation } from "@/lib/autopilot/service";
import { readJson, str } from "@/lib/pricing/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * POST /api/autopilot/reply { conversationId, mode?: "draft" | "auto" }
 * "draft" (standard): lager et AI-utkast med fakta fra booking og eiendom.
 * "auto": følger autopilot-innstillingene og kan planlegge utsending.
 */
export async function POST(req: Request) {
  const body = await readJson(req);
  const conversationId = str(body.conversationId);
  if (!conversationId) return jsonError(400, "conversationId mangler.", "invalid_input");
  return withOrg({ permission: "inbox.view" }, async ({ org, db }) => {
    const limit = checkRateLimit(org.user.id);
    if (!limit.ok) return jsonError(429, "For mange AI-forespørsler. Prøv igjen om litt.", "rate_limited");
    try {
      const result = await replyToConversation(db, {
        orgId: org.organization.id,
        conversationId,
        caller: await getAiCaller(req),
        trigger: body.mode === "auto" ? "auto" : "manual",
        signal: req.signal,
      });
      return NextResponse.json(result);
    } catch (err) {
      return autopilotErrorResponse(err);
    }
  });
}
