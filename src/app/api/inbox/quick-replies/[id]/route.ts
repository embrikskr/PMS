import { getInboxAccess, quickReplyStore, unauthorized } from "@/lib/inbox/access";
import { validateQuickReply } from "@/lib/inbox/quick-replies";
import { reportError } from "@/lib/observability";
import { hasPermission } from "@/lib/auth";

export const runtime = "nodejs";

// Innboksen er for personale og oppover (ikke vaskere).
const noInboxAccess = () => Response.json({ error: "Du har ikke tilgang til innboksen.", code: "forbidden" }, { status: 403 });
export const dynamic = "force-dynamic";

const fail = (status: number, error: string, code: string) => Response.json({ error, code }, { status });

/** PATCH { title, body, language? } → { reply } */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await getInboxAccess();
  if (!access) return unauthorized();
  if (!(await hasPermission("inbox.view"))) return noInboxAccess();
  if (!access.canManage) return fail(403, "Du har ikke tilgang til å endre hurtigsvar.", "forbidden");
  const parsed = validateQuickReply(await req.json().catch(() => null));
  if (!parsed.ok) return fail(400, parsed.error, "invalid_input");
  try {
    const reply = await quickReplyStore(access).update(id, parsed.value);
    return reply ? Response.json({ reply }) : fail(404, "Fant ikke hurtigsvaret.", "not_found");
  } catch (err) {
    void reportError(err, { area: "other", step: "quick_replies_update" });
    return fail(500, "Kunne ikke lagre hurtigsvaret.", "internal_error");
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await getInboxAccess();
  if (!access) return unauthorized();
  if (!(await hasPermission("inbox.view"))) return noInboxAccess();
  if (!access.canManage) return fail(403, "Du har ikke tilgang til å endre hurtigsvar.", "forbidden");
  try {
    await quickReplyStore(access).remove(id);
    return Response.json({ ok: true });
  } catch (err) {
    void reportError(err, { area: "other", step: "quick_replies_delete" });
    return fail(500, "Kunne ikke slette hurtigsvaret.", "internal_error");
  }
}
