import { handle, json, rateLimited } from "@/lib/booking/http";
import { reserve, type ReserveInput } from "@/lib/booking/service";

/** Gjesten bekrefter: datoene holdes i 30 minutter mens gjesten betaler. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string; listingId: string }> }) {
  try {
    if (rateLimited(req)) return json({ error: "For mange forsøk. Vent litt og prøv igjen." }, 429);
    const { slug, listingId } = await params;
    const b = (await req.json().catch(() => ({}))) as Partial<ReserveInput>;
    const res = await reserve({
      slug,
      listingId,
      checkIn: String(b.checkIn ?? ""),
      checkOut: String(b.checkOut ?? ""),
      adults: Number(b.adults ?? 1),
      children: Number(b.children ?? 0),
      guest: { name: String(b.guest?.name ?? ""), email: String(b.guest?.email ?? ""), phone: b.guest?.phone ? String(b.guest.phone) : undefined },
      note: b.note ? String(b.note) : undefined,
    });
    return json(res, 201);
  } catch (err) {
    return handle(err);
  }
}
