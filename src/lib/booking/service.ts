/**
 * Direktebooking: prisberegning, ledighet og reservasjon med betaling.
 * Prisen regnes alltid ut på serveren; klienten sender bare datoer og antall gjester.
 */
import { formatMoney } from "@/lib/billing/money";
import type { StayLineInput, StayQuote } from "@/lib/billing/tax";
import { buildQuote, createPaymentRequest, expireStaleHolds } from "@/lib/payments/service";
import { HOLD_MINUTES } from "./demo-repo";
import { eachNight, isIsoDate, nightsBetween, todayIso } from "./dates";
import { getBookingRepo, type Listing } from "./index";

export const MAX_NIGHTS = 60;

export class BookingError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export interface DirectQuote {
  available: boolean;
  reason: string | null;
  nights: number;
  nightly: { date: string; price: number }[];
  quote: StayQuote | null;
  /** Prislinjene quote er regnet fra (før mva og besøksbidrag). */
  lines: StayLineInput[];
}

async function load(slug: string, listingId: string) {
  const found = await getBookingRepo().getListing(slug, listingId);
  if (!found) throw new BookingError("Fant ikke overnattingsstedet", 404);
  return found;
}

export async function quoteDirect(slug: string, listingId: string, checkIn: string, checkOut: string, guests: number): Promise<DirectQuote> {
  const { site, listing } = await load(slug, listingId);
  await expireStaleHolds(site.organizationId);
  const fail = (reason: string, nights = 0): DirectQuote => ({ available: false, reason, nights, nightly: [], quote: null, lines: [] });
  if (!isIsoDate(checkIn) || !isIsoDate(checkOut)) return fail("Velg datoer");
  const nights = nightsBetween(checkIn, checkOut);
  if (checkIn < todayIso()) return fail("Innsjekk kan ikke være i fortiden");
  if (nights <= 0) return fail("Utsjekk må være etter innsjekk");
  if (nights > MAX_NIGHTS) return fail(`Maks ${MAX_NIGHTS} netter. Ta kontakt for lengre opphold.`, nights);
  if (nights < listing.minNights) return fail(`Minst ${listing.minNights} netter`, nights);
  if (!Number.isInteger(guests) || guests < 1) return fail("Velg antall gjester", nights);
  if (guests > listing.maxGuests) return fail(`Plass til maks ${listing.maxGuests} gjester`, nights);

  const repo = getBookingRepo();
  const [blocked, prices] = await Promise.all([
    repo.getBlockedNights(listing.id, checkIn, checkOut),
    repo.getNightlyPrices(listing.id, checkIn, checkOut),
  ]);
  if (blocked.length > 0) return fail("Noen av nettene er allerede booket", nights);
  const nightly = eachNight(checkIn, checkOut).map((date) => ({ date, price: prices[date] }));
  if (nightly.some((n) => !n.price)) return fail("Ikke åpent for booking på disse datoene", nights);

  const accommodation = nightly.reduce((s, n) => s + n.price, 0);
  const avg = Math.round(accommodation / nights);
  const lines = [
    {
      kind: "accommodation" as const,
      description: `${nights} netter × ${formatMoney(avg, listing.currency)}`,
      amount: accommodation,
    },
    ...(listing.cleaningFee > 0 ? [{ kind: "cleaning" as const, description: "Sluttrengjøring", amount: listing.cleaningFee }] : []),
  ];
  const quote = await buildQuote(site.organizationId, listing.propertyId, taxOverrides(listing), checkIn, nights, lines);
  return { available: true, reason: null, nights, nightly, quote, lines };
}

function taxOverrides(l: Listing) {
  return { country: l.country, municipalityCode: l.municipalityCode };
}

export interface ReserveInput {
  slug: string;
  listingId: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  guest: { name: string; email: string; phone?: string };
  note?: string;
}

/** Holder datoene og lager betalingen. Returnerer betalingssiden gjesten sendes til. */
export async function reserve(input: ReserveInput): Promise<{ paymentId: string; bookingCode: string; payUrl: string }> {
  const name = input.guest.name?.trim();
  const email = input.guest.email?.trim();
  if (!name || name.length > 120) throw new BookingError("Skriv inn navnet ditt");
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) throw new BookingError("Skriv inn en gyldig e-post");
  const adults = Math.floor(Number(input.adults));
  const children = Math.max(0, Math.floor(Number(input.children) || 0));
  if (!(adults >= 1)) throw new BookingError("Minst én voksen");

  const { site, listing } = await load(input.slug, input.listingId);
  const q = await quoteDirect(input.slug, input.listingId, input.checkIn, input.checkOut, adults + children);
  if (!q.available || !q.quote) throw new BookingError(q.reason ?? "Ikke tilgjengelig", 409);

  const repo = getBookingRepo();
  const booking = await repo.createPendingBooking({
    organizationId: site.organizationId,
    siteSlug: site.slug,
    listingId: listing.id,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    adults,
    children,
    guest: { name, email, phone: input.guest.phone?.trim() || undefined },
    note: input.note?.slice(0, 1000),
    total: q.quote.grossTotal,
    currency: q.quote.currency,
  });

  // Med databasen hindrer exclusion-constrainten på bookings.stay dobbeltbooking ved samtidige forsøk.
  const payment = await createPaymentRequest({
    organizationId: site.organizationId,
    bookingId: booking.id,
    propertyId: listing.propertyId,
    guest: { name, email, phone: input.guest.phone?.trim() || undefined },
    stay: {
      propertyName: listing.name,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      nights: q.nights,
      guests: adults + children,
      imageUrl: listing.images[0],
    },
    lines: q.lines,
    description: `${listing.name}, ${q.nights} netter (${booking.code})`,
    expiresInHours: HOLD_MINUTES / 60,
    taxOverrides: taxOverrides(listing),
  });
  if (payment.amount !== q.quote.grossTotal) {
    // Skal aldri skje: samme beregning to ganger. Vi avbryter heller enn å ta feil beløp.
    await repo.releaseBooking(booking.id, "Prisavvik");
    throw new BookingError("Prisen endret seg. Prøv igjen.", 409);
  }
  return { paymentId: payment.id, bookingCode: booking.code, payUrl: `/betal/${payment.id}` };
}
