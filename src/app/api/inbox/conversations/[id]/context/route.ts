import { getInboxAccess, unauthorized } from "@/lib/inbox/access";
import { conversationContext } from "@/lib/inbox/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET → ekte fakta om samtalen til hurtigsvar og AI (dørkode fra smartlåsen,
 * lenke til gjesteguide, adresse) og hvordan et svar faktisk blir sendt.
 * Det som ikke finnes er null.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await getInboxAccess();
  if (!access) return unauthorized();
  const ctx = await conversationContext(access, id);
  if (!ctx) return Response.json({ error: "Fant ikke samtalen", code: "not_found" }, { status: 404 });
  return Response.json(ctx, { headers: { "Cache-Control": "no-store" } });
}
