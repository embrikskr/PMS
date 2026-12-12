import { addDaysIso, isIsoDate, todayIso } from "@/lib/booking/dates";
import { handle, json } from "@/lib/booking/http";
import { getBookingRepo } from "@/lib/booking";
import { BookingError } from "@/lib/booking/service";

/** Opptatte netter og pris per natt for kalenderen. Maks 120 dager per kall. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string; listingId: string }> }) {
  try {
    const { slug, listingId } = await params;
    const url = new URL(req.url);
    const from = url.searchParams.get("from") ?? todayIso();
    const to = url.searchParams.get("to") ?? addDaysIso(from, 62);
    if (!isIsoDate(from) || !isIsoDate(to) || to <= from || to > addDaysIso(from, 120)) throw new BookingError("Ugyldig periode");
    const repo = getBookingRepo();
    if (!(await repo.getListing(slug, listingId))) throw new BookingError("Fant ikke overnattingsstedet", 404);
    const [blocked, prices] = await Promise.all([repo.getBlockedNights(listingId, from, to), repo.getNightlyPrices(listingId, from, to)]);
    return json({ blocked, prices });
  } catch (err) {
    return handle(err);
  }
}
