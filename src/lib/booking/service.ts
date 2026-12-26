/**
 * Direktebooking: prisberegning, ledighet og reservasjon med betaling.
 * Prisen regnes alltid ut på serveren; klienten sender bare datoer og antall gjester.
 */
import { randomBytes } from "node:crypto";
import type { StayLineInput, StayQuote } from "@/lib/billing/tax";
import { ct } from "@/lib/checkin/i18n";
import { getRequirements } from "@/lib/checkin/service";
import type { GuestLang } from "@/lib/guest-lang";
import { reportError } from "@/lib/observability";
import { describePolicy, type CancellationPolicyId } from "@/lib/payments/policies";
import { getCancellationPolicy } from "@/lib/payments/policy-store";
import { describeProtection, getDamageProtection, type DamageProtection } from "@/lib/payments/protection";
import { buildQuote, createPaymentRequest, expireStaleHolds } from "@/lib/payments/service";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { addDaysIso, eachNight, isIsoDate, nightsBetween, todayIso } from "./dates";
import { getHoldStore, HOLD_MINUTES } from "./hold-store";
import { releaseExpiredHolds, withListingLock } from "./holds";
import { bt, fmtMoney } from "./i18n";
import { getBookingRepo, type BookingSite, type Listing } from "./index";
import { hashIp, MAX_ACTIVE_HOLDS, overLimit } from "./limits";

export const MAX_NIGHTS = 60;
/** Hvor langt frem i tid innsjekk kan ligge. */
export const MAX_ADVANCE_DAYS = 540;

export type BookingErrorCode = "invalid" | "not_found" | "unavailable" | "just_taken" | "terms_required" | "rate_limited" | "too_many_holds" | "price_changed";

export class BookingError extends Error {
  constructor(
    message: string,
    public status = 400,
    public code: BookingErrorCode = "invalid",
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
  /** Prislinjene quote er regnet fra (før mva og besøksbidrag), inkl. skadegebyr/depositum. */
  lines: StayLineInput[];
  /** Vertens skadedekning (skadegebyr eller depositum) som gjaldt da prisen ble regnet. */
  protection: DamageProtection | null;
}

/** Bookingflyten virker bare for organisasjoner med publisert nettside. */
export async function sitePublished(slug: string): Promise<boolean> {
  try {
    const { isSitePublished } = await import("@/lib/site");
    return await isSitePublished(slug);
  } catch (err) {
    await reportError(err, { area: "booking", step: "site-published" });
    // Lukket ved feil når databasen er satt opp: en upublisert konto skal aldri kunne bookes fordi
    // oppslaget feilet. Bare demo (ingen database) holdes åpen.
    return !isSupabaseConfigured;
  }
}

async function load(slug: string, listingId: string, lang: GuestLang): Promise<{ site: BookingSite; listing: Listing }> {
  const found = (await sitePublished(slug)) ? await getBookingRepo().getListing(slug, listingId) : null;
  if (!found) throw new BookingError(bt(lang).errNotFound, 404, "not_found");
  return found;
}

/** Rydder utløpte reservasjoner før ledighet leses. Feil her skal ikke stoppe gjesten. */
async function tidy(organizationId: string, listingId: string, locked = false) {
  try {
    await expireStaleHolds(organizationId);
  } catch (err) {
    await reportError(err, { area: "booking", step: "expire-payments" });
  }
  await releaseExpiredHolds(listingId, new Date(), { locked });
}

export async function quoteDirect(slug: string, listingId: string, checkIn: string, checkOut: string, guests: number, lang: GuestLang = "nb"): Promise<DirectQuote> {
  const { site, listing } = await load(slug, listingId, lang);
  await tidy(site.organizationId, listing.id);
  return quoteLoaded(site, listing, checkIn, checkOut, guests, lang);
}

async function quoteLoaded(site: BookingSite, listing: Listing, checkIn: string, checkOut: string, guests: number, lang: GuestLang): Promise<DirectQuote> {
  const t = bt(lang);
  const fail = (reason: string, nights = 0): DirectQuote => ({ available: false, reason, nights, nightly: [], quote: null, lines: [], protection: null });
  if (!isIsoDate(checkIn) || !isIsoDate(checkOut)) return fail(t.errPickDates);
  const nights = nightsBetween(checkIn, checkOut);
  if (checkIn < todayIso()) return fail(t.errPast);
  if (nights <= 0) return fail(t.errCheckoutAfter);
  if (nights > MAX_NIGHTS) return fail(t.errMaxNights(MAX_NIGHTS), nights);
  if (checkIn > addDaysIso(todayIso(), MAX_ADVANCE_DAYS)) return fail(t.errTooFarAhead, nights);
  if (nights < listing.minNights) return fail(t.errMinNights(listing.minNights), nights);
  if (!Number.isInteger(guests) || guests < 1) return fail(t.errPickGuests, nights);
  if (guests > listing.maxGuests) return fail(t.errMaxGuests(listing.maxGuests), nights);

  const repo = getBookingRepo();
  const [blocked, prices] = await Promise.all([
    repo.getBlockedNights(listing.id, checkIn, checkOut),
    repo.getNightlyPrices(listing.id, checkIn, checkOut),
  ]);
  if (blocked.length > 0) return fail(t.errSomeBooked, nights);
  const nightly = eachNight(checkIn, checkOut).map((date) => ({ date, price: prices[date] }));
  if (nightly.some((n) => !n.price)) return fail(t.errNotOpen, nights);

  const accommodation = nightly.reduce((s, n) => s + n.price, 0);
  const avg = Math.round(accommodation / nights);
  // Skadegebyr (inngår i totalen) eller depositum (reserveres på kortet nær innsjekk, utenfor totalen).
  const protection = await getDamageProtection(site.organizationId, listing.propertyId, lang);
  const lines: StayLineInput[] = [
    {
      kind: "accommodation" as const,
      description: t.nightsTimes(nights, fmtMoney(avg, listing.currency, lang)),
      amount: accommodation,
    },
    ...(listing.cleaningFee > 0 ? [{ kind: "cleaning" as const, description: t.cleaning, amount: listing.cleaningFee }] : []),
    ...protection.lines,
  ];
  const quote = await buildQuote(site.organizationId, listing.propertyId, taxOverrides(listing), checkIn, nights, lines);
  return { available: true, reason: null, nights, nightly, quote, lines, protection };
}

function taxOverrides(l: Listing) {
  return { country: l.country, municipalityCode: l.municipalityCode };
}

export interface CheckoutTerms {
  policy: { id: CancellationPolicyId; lines: string[] };
  houseRules: string[];
  /** Forklaring av skadegebyr eller depositum på gjestens språk. Tom når verten ikke bruker det. */
  protection: string[];
  /** Vertens vilkår, på gjestens språk. */
  termsUrl: string;
  /** Det gjesten må gjøre før innsjekk (ID-sjekk, leiekontrakt). Tom når verten ikke krever noe. */
  checkin: { lines: string[]; contractUrl: string | null };
  holdMinutes: number;
}

/** Det gjesten må se før betaling: avbestillingsregel, husregler og lenke til vilkårene. */
export async function checkoutTerms(site: Pick<BookingSite, "organizationId" | "slug">, listing: Pick<Listing, "id" | "propertyId" | "houseRules" | "currency">, lang: GuestLang): Promise<CheckoutTerms> {
  const [policy, prot, checkin] = await Promise.all([
    getCancellationPolicy(site.organizationId, listing.propertyId),
    getDamageProtection(site.organizationId, listing.propertyId, lang).catch(async (err) => {
      await reportError(err, { area: "booking", step: "damage-protection" });
      return null;
    }),
    getRequirements(site.organizationId, listing.propertyId).catch(async (err) => {
      await reportError(err, { area: "booking", step: "checkin-requirements" });
      return null;
    }),
  ]);
  const ct_ = ct(lang);
  const checkinLines = checkin && (checkin.requireId || checkin.requireContract)
    ? [...(checkin.requireId ? [ct_.beforeId] : []), ...(checkin.requireContract ? [ct_.beforeContract] : []), ct_.beforeUnlock]
    : [];
  return {
    policy: { id: policy.id, lines: describePolicy(policy, lang) },
    protection: prot ? describeProtection(prot, lang, listing.currency) : [],
    houseRules: (listing.houseRules ?? "").split(/\r?\n/).map((l) => l.replace(/^[-•*]\s*/, "").trim()).filter(Boolean),
    termsUrl: `/book/${encodeURIComponent(site.slug)}/vilkar?lang=${lang}`,
    checkin: {
      lines: checkinLines,
      contractUrl: checkin?.requireContract ? `/book/${encodeURIComponent(site.slug)}/${encodeURIComponent(listing.id)}/kontrakt?lang=${lang}` : null,
    },
    holdMinutes: HOLD_MINUTES,
  };
}

/** Pris og vilkår i ett kall (for skjemaet). */
export async function quoteWithTerms(slug: string, listingId: string, checkIn: string, checkOut: string, guests: number, lang: GuestLang = "nb") {
  const { site, listing } = await load(slug, listingId, lang);
  await tidy(site.organizationId, listing.id);
  const [q, terms] = await Promise.all([quoteLoaded(site, listing, checkIn, checkOut, guests, lang), checkoutTerms(site, listing, lang)]);
  return { ...q, terms };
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
  /** Gjesten har krysset av for vilkår og avbestillingsregler. Påkrevd. */
  acceptTerms: boolean;
  lang?: GuestLang;
  /** Brukes bare til misbruksvern (lagres som hash). */
  ip?: string;
  /** Skjult felt som mennesker ikke fyller ut. */
  honeypot?: string;
}

export interface ReserveResult {
  paymentId: string;
  bookingCode: string;
  payUrl: string;
  /** Når reservasjonen utløper hvis den ikke betales. */
  expiresAt: string;
}

/** Feilen datalaget (og databasens sperre mot dobbeltbooking) gir når datoene ikke lenger er ledige. */
function isTakenError(err: unknown) {
  const m = err instanceof Error ? err.message : String(err);
  return /ikke ledige|overlap|23P01|opptatt/i.test(m);
}

/** Holder datoene i HOLD_MINUTES og lager betalingen. Returnerer betalingssiden gjesten sendes til. */
export async function reserve(input: ReserveInput): Promise<ReserveResult> {
  const lang = input.lang ?? "nb";
  const t = bt(lang);
  if (input.honeypot?.trim()) throw new BookingError(t.errGeneric, 400);
  const name = input.guest.name?.trim();
  const email = input.guest.email?.trim().toLowerCase();
  if (!name || name.length > 120) throw new BookingError(t.errName);
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BookingError(t.errEmail);
  const phone = input.guest.phone?.trim().slice(0, 40) || undefined;
  const adults = Math.floor(Number(input.adults));
  const children = Math.max(0, Math.floor(Number(input.children) || 0));
  if (!(adults >= 1)) throw new BookingError(t.errOneAdult);
  if (input.acceptTerms !== true) throw new BookingError(t.errTerms, 400, "terms_required");

  const { site, listing } = await load(input.slug, input.listingId, lang);
  if (overLimit(`reserve:email:${email}`, 5, 3_600_000)) throw new BookingError(t.errTooMany, 429, "rate_limited");
  const ipHash = input.ip ? hashIp(input.ip) : null;
  const store = getHoldStore();

  return withListingLock(listing.id, async () => {
    await tidy(site.organizationId, listing.id, true);

    // Tak på samtidige ubetalte reservasjoner.
    const [byIp, byEmail, byListing, byOrg] = await Promise.all([
      ipHash ? store.listActive({ ipHash }) : Promise.resolve([]),
      store.listActive({ email }),
      store.listActive({ listingId: listing.id }),
      store.listActive({ organizationId: site.organizationId }),
    ]);
    if (byIp.length >= MAX_ACTIVE_HOLDS.perIp || byEmail.length >= MAX_ACTIVE_HOLDS.perEmail) throw new BookingError(t.errTooManyHolds, 429, "too_many_holds");
    if (byListing.length >= MAX_ACTIVE_HOLDS.perListing || byOrg.length >= MAX_ACTIVE_HOLDS.perOrganization) throw new BookingError(t.errTooMany, 429, "rate_limited");

    const q = await quoteLoaded(site, listing, input.checkIn, input.checkOut, adults + children, lang);
    if (!q.available || !q.quote) {
      const taken = q.reason === t.errSomeBooked;
      throw new BookingError(taken ? t.errJustTaken : (q.reason ?? t.errGeneric), 409, taken ? "just_taken" : "unavailable");
    }
    const policy = await getCancellationPolicy(site.organizationId, listing.propertyId);

    const repo = getBookingRepo();
    let booking: { id: string; code: string };
    try {
      booking = await repo.createPendingBooking({
        organizationId: site.organizationId,
        siteSlug: site.slug,
        listingId: listing.id,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
        adults,
        children,
        guest: { name, email, phone },
        note: input.note?.slice(0, 1000),
        total: q.quote.grossTotal,
        currency: q.quote.currency,
      });
    } catch (err) {
      // To gjester samtidig: databasen (eller datalaget i demo) slipper bare den første gjennom.
      if (isTakenError(err)) throw new BookingError(t.errJustTaken, 409, "just_taken");
      throw err;
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + HOLD_MINUTES * 60_000).toISOString();
    try {
      await store.create({
        bookingId: booking.id,
        bookingCode: booking.code,
        organizationId: site.organizationId,
        siteSlug: site.slug,
        listingId: listing.id,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
        status: "active",
        expiresAt,
        paymentId: null,
        guest: { name, email, phone },
        guests: adults + children,
        lang,
        ipHash,
        termsAcceptedAt: now.toISOString(),
        policyId: policy.id,
        total: q.quote.grossTotal,
        paid: 0,
        currency: q.quote.currency,
        quote: q.quote,
        portalToken: randomBytes(18).toString("base64url"),
        confirmationSentAt: null,
        hostNotifiedAt: null,
        refundAlertAt: null,
        createdAt: now.toISOString(),
      });
      const payment = await createPaymentRequest({
        organizationId: site.organizationId,
        bookingId: booking.id,
        propertyId: listing.propertyId,
        guest: { name, email, phone },
        stay: {
          propertyName: listing.name,
          checkIn: input.checkIn,
          checkOut: input.checkOut,
          nights: q.nights,
          guests: adults + children,
          imageUrl: listing.images[0],
        },
        lines: q.lines,
        description: `${listing.name}, ${t.nights(q.nights)} (${booking.code})`,
        expiresInHours: HOLD_MINUTES / 60,
        taxOverrides: taxOverrides(listing),
        damageProtection: q.protection,
        guestLang: lang,
        // Bookingbekreftelsen inneholder betalt beløp: gjesten skal ikke få to e-poster.
        sendReceipt: false,
      });
      if (payment.amount !== q.quote.grossTotal) {
        // Skal aldri skje: samme beregning to ganger. Vi avbryter heller enn å ta feil beløp.
        throw new BookingError(t.errPriceChanged, 409, "price_changed");
      }
      await store.update(booking.id, { paymentId: payment.id });
      return { paymentId: payment.id, bookingCode: booking.code, payUrl: `/betal/${payment.id}?lang=${lang}`, expiresAt };
    } catch (err) {
      // Uten betaling skal ikke datoene stå sperret.
      await store.transition(booking.id, ["active"], "released").catch(() => false);
      await repo.releaseBooking(booking.id, "Reservasjonen kunne ikke fullføres").catch((e) => reportError(e, { area: "booking", step: "rollback", bookingId: booking.id }));
      throw err;
    }
  });
}
