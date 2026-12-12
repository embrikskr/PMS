import { SendError } from "@/lib/inbox/service";
import { sendMessage } from "@/lib/inbox/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Send svar fra innboksen. Body: {text}. Svarer {message:{id,status,medium,sentAt,error}}. */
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
  try {
    text = ((await req.json()) as { text?: unknown }).text;
  } catch {
    return Response.json({ error: "Ugyldig JSON" }, { status: 400 });
  }
  if (typeof text !== "string") return Response.json({ error: "Mangler text" }, { status: 400 });

  try {
    const message = await sendMessage(conv.id, text, { organizationId: conv.organization_id, userId: user.id });
    return Response.json({ message }, { status: message.status === "failed" ? 502 : 201 });
  } catch (err) {
    if (err instanceof SendError) return Response.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
