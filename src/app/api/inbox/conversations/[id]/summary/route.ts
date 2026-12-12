import { getAiCaller } from "@/lib/ai/auth";
import { isAiConfigured } from "@/lib/ai/client";
import { aiErrorResponse } from "@/lib/ai/http";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import { TASKS } from "@/lib/ai/tasks";
import { getRepo } from "@/lib/data";
import { getInboxAccess, unauthorized, type InboxAccess } from "@/lib/inbox/access";
import { inboxAiCache, summaryIsStale, type ConversationSummary } from "@/lib/inbox/ai-cache";
import { reportError } from "@/lib/observability";
import { hasPermission } from "@/lib/auth";

export const runtime = "nodejs";

// Innboksen er for personale og oppover (ikke vaskere).
const noInboxAccess = () => Response.json({ error: "Du har ikke tilgang til innboksen.", code: "forbidden" }, { status: 403 });
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Loaded = {
  messages: { fra: string; tekst: string; tid: string }[];
  booking: Record<string, unknown> | null;
  cached: ConversationSummary | null;
};

async function load(access: InboxAccess, id: string): Promise<Loaded | null> {
  if (access.mode === "demo") {
    const s = await (await getRepo()).snapshot();
    const c = s.conversations.find((x) => x.id === id);
    if (!c) return null;
    const b = s.bookings.find((x) => x.id === c.bookingId);
    return {
      messages: c.messages.filter((m) => m.status !== "draft" && m.from !== "system").map((m) => ({ fra: m.from === "guest" ? "gjest" : "vert", tekst: m.text.slice(0, 2000), tid: m.at.toISOString() })),
      booking: b ? { innsjekk: b.checkIn.toISOString().slice(0, 10), utsjekk: b.checkOut.toISOString().slice(0, 10), netter: b.nights, kanal: b.channel, status: b.status, voksne: b.adults, barn: b.children } : null,
      cached: inboxAiCache().summaries.get(id) ?? null,
    };
  }
  const { db, orgId } = access;
  const conv = await db.from("conversations").select("id, booking_id").eq("organization_id", orgId).eq("id", id).maybeSingle();
  if (conv.error || !conv.data) return null;
  const [msgs, booking, cached] = await Promise.all([
    db.from("messages").select("direction, sender_type, status, body, created_at, sent_at").eq("organization_id", orgId).eq("conversation_id", id).order("created_at").limit(200),
    conv.data.booking_id
      ? db.from("bookings").select("status, check_in, check_out, nights, channel, adults, children").eq("organization_id", orgId).eq("id", conv.data.booking_id).maybeSingle()
      : Promise.resolve({ data: null }),
    db.from("conversation_summaries").select("summary, highlights, open_questions, message_count, updated_at").eq("conversation_id", id).maybeSingle(),
  ]);
  type M = { direction: string; sender_type: string; status: string; body: string; created_at: string; sent_at: string | null };
  const b = booking.data as Record<string, unknown> | null;
  const row = cached.data as { summary: string; highlights: string[]; open_questions: string[]; message_count: number; updated_at: string } | null;
  return {
    messages: ((msgs.data ?? []) as M[])
      .filter((m) => m.status !== "draft" && m.status !== "failed" && m.sender_type !== "system")
      .map((m) => ({ fra: m.direction === "inbound" ? "gjest" : "vert", tekst: m.body.slice(0, 2000), tid: m.sent_at ?? m.created_at })),
    booking: b ? { innsjekk: b.check_in, utsjekk: b.check_out, netter: b.nights, kanal: b.channel, status: b.status, voksne: b.adults, barn: b.children } : null,
    cached: row ? { summary: row.summary, highlights: row.highlights ?? [], openQuestions: row.open_questions ?? [], messageCount: row.message_count, updatedAt: row.updated_at } : null,
  };
}

/** GET → lagret sammendrag (lager ikke noe nytt): { summary | null, stale, messageCount } */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await getInboxAccess();
  if (!access) return unauthorized();
  if (!(await hasPermission("inbox.view"))) return noInboxAccess();
  const data = await load(access, id);
  if (!data) return Response.json({ error: "Fant ikke samtalen", code: "not_found" }, { status: 404 });
  return Response.json({ summary: data.cached, stale: summaryIsStale(data.cached, data.messages.length), messageCount: data.messages.length });
}

/** POST → sammendrag. Gjenbruker det lagrede når det ikke har kommet nye meldinger. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await getInboxAccess();
  if (!access) return unauthorized();
  if (!(await hasPermission("inbox.view"))) return noInboxAccess();
  const caller = await getAiCaller(req);
  if (!caller) return unauthorized();
  const data = await load(access, id);
  if (!data) return Response.json({ error: "Fant ikke samtalen", code: "not_found" }, { status: 404 });
  const count = data.messages.length;
  if (data.cached && !summaryIsStale(data.cached, count)) return Response.json({ summary: data.cached, stale: false, messageCount: count, cached: true });
  if (count === 0) return Response.json({ error: "Samtalen har ingen meldinger ennå.", code: "empty" }, { status: 400 });
  if (!isAiConfigured()) return Response.json({ error: "AI er ikke satt opp ennå.", code: "ai_not_configured", demo: access.mode === "demo" }, { status: 503 });
  const limit = checkRateLimit(caller.userId);
  if (!limit.ok) return Response.json({ error: "For mange AI-forespørsler. Prøv igjen om litt.", code: "rate_limited" }, { status: 429 });

  try {
    const out = await TASKS.summary.run({ booking: data.booking, guest: null, messages: data.messages }, { caller, signal: req.signal });
    const summary: ConversationSummary = {
      summary: out.text,
      highlights: (out.data?.highlights as string[]) ?? [],
      openQuestions: (out.data?.openQuestions as string[]) ?? [],
      messageCount: count,
      updatedAt: new Date().toISOString(),
    };
    if (access.mode === "demo") {
      inboxAiCache().summaries.set(id, summary);
    } else {
      const { error } = await access.db.from("conversation_summaries").upsert(
        {
          conversation_id: id,
          organization_id: access.orgId,
          summary: summary.summary,
          highlights: summary.highlights,
          open_questions: summary.openQuestions,
          message_count: count,
          updated_at: summary.updatedAt,
        },
        { onConflict: "conversation_id" },
      );
      if (error) void reportError(new Error(error.message), { area: "ai", step: "summary_store" });
    }
    return Response.json({ summary, stale: false, messageCount: count, cached: false });
  } catch (err) {
    const res = aiErrorResponse(err, "summary");
    if (res) return res;
    void reportError(err, { area: "ai", task: "summary" });
    return Response.json({ error: "Kunne ikke lage sammendrag.", code: "internal_error" }, { status: 500 });
  }
}
