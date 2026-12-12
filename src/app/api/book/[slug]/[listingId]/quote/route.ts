import { handle, json } from "@/lib/booking/http";
import { quoteDirect } from "@/lib/booking/service";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string; listingId: string }> }) {
  try {
    const { slug, listingId } = await params;
    const b = (await req.json().catch(() => ({}))) as { checkIn?: string; checkOut?: string; guests?: number };
    const q = await quoteDirect(slug, listingId, String(b.checkIn ?? ""), String(b.checkOut ?? ""), Number(b.guests ?? 1));
    return json({ available: q.available, reason: q.reason, nights: q.nights, quote: q.quote });
  } catch (err) {
    return handle(err);
  }
}
