import { getInboxAccess, quickReplyStore, unauthorized } from "@/lib/inbox/access";
import { validateQuickReply } from "@/lib/inbox/quick-replies";
import { reportError } from "@/lib/observability";
import { hasPermission } from "@/lib/auth";

export const runtime = "nodejs";

// Innboksen er for personale og oppover (ikke vaskere).
const noInboxAccess = () => Response.json({ error: "Du har ikke tilgang til innboksen.", code: "forbidden" }, { status: 403 });
export const dynamic = "force-dynamic";

const fail = (status: number, error: string, code: string) => Response.json({ error, code }, { status });

/** GET /api/inbox/quick-replies → { replies, canManage } */
export async function GET() {
  const access = await getInboxAccess();
  if (!access) return unauthorized();
  if (!(await hasPermission("inbox.view"))) return noInboxAccess();
  try {
    return Response.json({ replies: await quickReplyStore(access).list(), canManage: access.canManage });
  } catch (err) {
    void reportError(err, { area: "other", step: "quick_replies_list" });
    return fail(500, "Kunne ikke hente hurtigsvar.", "internal_error");
  }
}

/** POST { title, body, language? } → { reply } */
export async function POST(req: Request) {
  const access = await getInboxAccess();
  if (!access) return unauthorized();
  if (!(await hasPermission("inbox.view"))) return noInboxAccess();
  if (!access.canManage) return fail(403, "Du har ikke tilgang til å endre hurtigsvar.", "forbidden");
  const parsed = validateQuickReply(await req.json().catch(() => null));
  if (!parsed.ok) return fail(400, parsed.error, "invalid_input");
  try {
    return Response.json({ reply: await quickReplyStore(access).create(parsed.value) }, { status: 201 });
  } catch (err) {
    void reportError(err, { area: "other", step: "quick_replies_create" });
    return fail(500, "Kunne ikke lagre hurtigsvaret.", "internal_error");
  }
}

/** PUT { order: string[] } → { replies } (ny rekkefølge) */
export async function PUT(req: Request) {
  const access = await getInboxAccess();
  if (!access) return unauthorized();
  if (!(await hasPermission("inbox.view"))) return noInboxAccess();
  if (!access.canManage) return fail(403, "Du har ikke tilgang til å endre hurtigsvar.", "forbidden");
  const body = (await req.json().catch(() => null)) as { order?: unknown } | null;
  const order = Array.isArray(body?.order) && body.order.length <= 200 && body.order.every((x) => typeof x === "string") ? (body.order as string[]) : null;
  if (!order) return fail(400, "Mangler rekkefølge.", "invalid_input");
  try {
    const store = quickReplyStore(access);
    await store.reorder(order);
    return Response.json({ replies: await store.list() });
  } catch (err) {
    void reportError(err, { area: "other", step: "quick_replies_reorder" });
    return fail(500, "Kunne ikke lagre rekkefølgen.", "internal_error");
  }
}
