import { addDaysIso, isIsoDate, todayIso } from "@/lib/booking/dates";
import { releaseExpiredHolds } from "@/lib/booking/holds";
import { handle, json, rateLimited, requestLang } from "@/lib/booking/http";
import { getBookingRepo } from "@/lib/booking";
import { bt } from "@/lib/booking/i18n";
import { BookingError, sitePublished } from "@/lib/booking/service";

/** Opptatte netter og pris per natt for kalenderen. Maks 120 dager per kall. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string; listingId: string }> }) {
  const lang = await requestLang(req);
  try {
    if (rateLimited(req, 120, 60_000, "availability")) return json({ error: bt(lang).errTooMany }, 429);
    const { slug, listingId } = await params;
    const url = new URL(req.url);
    const from = url.searchParams.get("from") ?? todayIso();
    const to = url.searchParams.get("to") ?? addDaysIso(from, 62);
    if (!isIsoDate(from) || !isIsoDate(to) || to <= from || to > addDaysIso(from, 120)) throw new BookingError(bt(lang).errPickDates);
    const repo = getBookingRepo();
    if (!(await sitePublished(slug)) || !(await repo.getListing(slug, listingId))) throw new BookingError(bt(lang).errNotFound, 404, "not_found");
    // Utløpte reservasjoner ryddes før ledighet leses (og filtreres uansett bort i getBlockedNights).
    await releaseExpiredHolds(listingId);
    const [blocked, prices] = await Promise.all([repo.getBlockedNights(listingId, from, to), repo.getNightlyPrices(listingId, from, to)]);
    return json({ blocked, prices });
  } catch (err) {
    return handle(err, lang);
  }
}
