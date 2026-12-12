import { timingSafeEqual } from "node:crypto";
import { handleInboundEmail, readInboxConfig } from "@/lib/inbox/service";
import { createInboxDeps } from "@/lib/inbox/server";
import type { PostmarkInbound } from "@/lib/inbox/transports/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function basicAuthOk(header: string | null, secret: string | null): boolean {
  if (!secret || !header?.startsWith("Basic ")) return false;
  const decoded = Buffer.from(header.slice(6), "base64").toString("utf-8");
  const password = decoded.slice(decoded.indexOf(":") + 1);
  const a = Buffer.from(password);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Postmark inbound-webhook. Sett webhook-URL i Postmark til
 * https://postmark:<INBOX_EMAIL_WEBHOOK_SECRET>@<domene>/api/inbox/email/inbound
 */
export async function POST(req: Request) {
  const cfg = readInboxConfig();
  if (!basicAuthOk(req.headers.get("authorization"), cfg.emailWebhookSecret)) {
    return Response.json({ error: "Ikke autorisert" }, { status: 401 });
  }
  let payload: PostmarkInbound;
  try {
    payload = (await req.json()) as PostmarkInbound;
  } catch {
    return Response.json({ error: "Ugyldig JSON" }, { status: 400 });
  }
  const res = await handleInboundEmail(createInboxDeps(), payload);
  // 200 også når vi ikke fant mottaker, ellers prøver Postmark igjen i det uendelige.
  return Response.json(res ?? { status: "unrouted" });
}
