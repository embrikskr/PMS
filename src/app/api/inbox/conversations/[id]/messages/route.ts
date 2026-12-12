import { hasUnfilled } from "@/lib/inbox/quick-replies";
import { SendError } from "@/lib/inbox/service";
import { sendMessage } from "@/lib/inbox/server";
import { reportError } from "@/lib/observability";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Send svar fra innboksen. Body: {text, draftId?}. Svarer {message:{id,status,medium,sentAt,error}}.
 * Direktebooking: e-post til gjesten med vertens e-post som Reply-To.
 * Kanalbooking: via kanalen (Channex). Uten Channex feiler sendingen med en ærlig forklaring.
 * draftId: et AI-utkast som erstattes av denne meldingen (slettes når meldingen er sendt).
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Ikke innlogget" }, { status: 401 });

  // RLS avgjør om brukeren kan se samtalen.
  const { data: conv } = await supabase.from("conversations").select("id,organization_id").eq("id", id).maybeSingle();
  if (!conv) return Response.json({ error: "Fant ikke samtalen" }, { status: 404 });

  let text: unknown;
  let draftId: unknown;
  try {
    const body = (await req.json()) as { text?: unknown; draftId?: unknown };
    text = body.text;
    draftId = body.draftId;
  } catch {
    return Response.json({ error: "Ugyldig JSON" }, { status: 400 });
  }
  if (typeof text !== "string") return Response.json({ error: "Mangler text" }, { status: 400 });
  // Felt som ikke er fylt ut (f.eks. dørkode) skal aldri nå gjesten.
  if (hasUnfilled(text)) {
    return Response.json({ error: "Meldingen har felt som ikke er fylt ut. Fyll inn eller fjern dem før du sender." }, { status: 400 });
  }

  try {
    const message = await sendMessage(conv.id, text, { organizationId: conv.organization_id, userId: user.id, replyTo: user.email ?? null });
    if (message.status !== "failed" && typeof draftId === "string") {
      // Rydd bort AI-utkastet som ble brukt (bare utkast, og bare i denne samtalen).
      const { error } = await supabase.from("messages").delete().eq("id", draftId).eq("conversation_id", conv.id).eq("status", "draft");
      if (error) void reportError(new Error(error.message), { area: "other", step: "inbox_draft_cleanup" });
    }
    return Response.json({ message }, { status: message.status === "failed" ? 502 : 201 });
  } catch (err) {
    if (err instanceof SendError) return Response.json({ error: err.message }, { status: err.status });
    void reportError(err, { area: "other", step: "inbox_send" });
    return Response.json({ error: "Meldingen kunne ikke sendes." }, { status: 500 });
  }
}
