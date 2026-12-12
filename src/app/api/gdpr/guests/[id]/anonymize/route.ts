import { NextResponse } from "next/server";
import { gdprErrorResponse, sameOrigin } from "@/lib/gdpr/http";
import { anonymizeGuest, requireGdprContext } from "@/lib/gdpr";

export const dynamic = "force-dynamic";

/** Anonymiser gjesten. Kan ikke angres. Bare eier og administrator. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!sameOrigin(req)) return NextResponse.json({ error: "Ugyldig forespørsel.", code: "bad_origin" }, { status: 403 });
    const { id } = await params;
    const ctx = await requireGdprContext();
    const result = await anonymizeGuest(ctx, id);
    return NextResponse.json({ ok: true, demo: ctx.mode === "demo", ...result });
  } catch (err) {
    return gdprErrorResponse(err);
  }
}
