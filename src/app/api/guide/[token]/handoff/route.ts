import { NextResponse } from "next/server";
import { getServiceRepo } from "@/lib/data";
import { bookingForGuest } from "@/lib/guidebook/guest";
import { peekGuideSource } from "@/lib/guidebook/service";
import { reportError } from "@/lib/observability";
import { rateLimited } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

/**
 * Gjesten sender et spørsmål guiden ikke kunne svare på, videre til verten. Havner i innboksen på
 * bookingens samtale. Krever gjestens personlige lenke (?b= eller ?g=), så ukjente ikke kan fylle innboksen.
 */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const limited = rateLimited(req, { bucket: "guide-handoff", limit: 5, windowMs: 60_000 });
  if (limited) return limited;
  const { token } = await params;
  const body = (await req.json().catch(() => null)) as { question?: string; b?: string; g?: string; lang?: string } | null;
  const question = (body?.question ?? "").trim().slice(0, 1000);
  if (!question) return NextResponse.json({ error: "Mangler spørsmål" }, { status: 400 });
  const src = await peekGuideSource(token);
  if (!src) return NextResponse.json({ error: "Fant ikke guiden" }, { status: 404 });
  const ref = await bookingForGuest(src, { b: body?.b, g: body?.g });
  if (!ref) return NextResponse.json({ error: "Lenken er ikke personlig", code: "no_booking" }, { status: 403 });
  try {
    const repo = getServiceRepo(ref.orgId);
    const booking = await repo.getBooking(ref.bookingId);
    await repo.receiveMessage({
      bookingId: ref.bookingId,
      guestId: booking?.guestId,
      propertyId: src.propertyId ?? undefined,
      channel: booking?.channel ?? "direct",
      body: `[Fra gjesteguiden] ${question}`,
      language: body?.lang,
      externalMessageId: `guide:${ref.bookingId}:${Date.now()}`,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    await reportError(e, { area: "guide", step: "handoff" });
    return NextResponse.json({ error: "Kunne ikke sende" }, { status: 500 });
  }
}
