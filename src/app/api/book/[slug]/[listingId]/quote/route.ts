import { handle, json, rateLimited, requestLang } from "@/lib/booking/http";
import { bt } from "@/lib/booking/i18n";
import { quoteWithTerms } from "@/lib/booking/service";

/** Pris (regnet på serveren) og det gjesten må se før betaling: avbestillingsregel, husregler, vilkår. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string; listingId: string }> }) {
  const b = (await req.json().catch(() => ({}))) as { checkIn?: string; checkOut?: string; guests?: number; lang?: string };
  const lang = await requestLang(req, b.lang);
  try {
    if (rateLimited(req, 60, 60_000, "quote")) return json({ error: bt(lang).errTooMany }, 429);
    const { slug, listingId } = await params;
    const q = await quoteWithTerms(slug, listingId, String(b.checkIn ?? ""), String(b.checkOut ?? ""), Number(b.guests ?? 1), lang);
    return json({ available: q.available, reason: q.reason, nights: q.nights, quote: q.quote, terms: q.terms });
  } catch (err) {
    return handle(err, lang);
  }
}
