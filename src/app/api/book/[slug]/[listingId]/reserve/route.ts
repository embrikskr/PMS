import { handle, json, rateLimited, requestLang } from "@/lib/booking/http";
import { bt } from "@/lib/booking/i18n";
import { clientIp } from "@/lib/booking/limits";
import { reserve, type ReserveInput } from "@/lib/booking/service";

/** Gjesten bekrefter: datoene holdes i 30 minutter mens gjesten betaler. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string; listingId: string }> }) {
  const b = (await req.json().catch(() => ({}))) as Partial<ReserveInput> & { website?: string };
  const lang = await requestLang(req, b.lang);
  try {
    // Per IP: noen få forsøk i minuttet, og et tak per time. Per e-post sjekkes i reserve().
    if (rateLimited(req, 6, 60_000) || rateLimited(req, 20, 3_600_000, "reserve-hour")) return json({ error: bt(lang).errTooMany, code: "rate_limited" }, 429);
    const { slug, listingId } = await params;
    const res = await reserve({
      slug,
      listingId,
      checkIn: String(b.checkIn ?? ""),
      checkOut: String(b.checkOut ?? ""),
      adults: Number(b.adults ?? 1),
      children: Number(b.children ?? 0),
      guest: { name: String(b.guest?.name ?? ""), email: String(b.guest?.email ?? ""), phone: b.guest?.phone ? String(b.guest.phone) : undefined },
      note: b.note ? String(b.note) : undefined,
      acceptTerms: b.acceptTerms === true,
      lang,
      ip: clientIp(req),
      honeypot: typeof b.website === "string" ? b.website : undefined,
    });
    return json(res, 201);
  } catch (err) {
    return handle(err, lang);
  }
}
