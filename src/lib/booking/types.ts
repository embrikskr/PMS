import type { Country } from "@/lib/billing/tax";
import type { Currency } from "@/lib/billing/money";

/** En bookbar enhet slik den vises på den offentlige bookingsiden. */
export interface Listing {
  id: string; // unit id
  propertyId: string;
  name: string;
  type: string;
  city: string;
  region: string;
  country: Country;
  currency: Currency;
  municipalityCode: string | null;
  images: string[];
  description: string;
  amenities: string[];
  maxGuests: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  checkInTime: string;
  checkOutTime: string;
  minNights: number;
  /** Øre */
  cleaningFee: number;
  /** Laveste natt-pris de neste månedene, i øre (for «fra»-pris). */
  fromPrice: number;
  rating: number | null;
  reviewCount: number;
  /** Gateadresse, vises i bekreftelsen etter betaling. */
  address?: string | null;
  houseRules?: string | null;
  /** Registreringsnummer for korttidsutleie (der kommunen/landet krever det). Vises på bookingsiden. */
  registrationNumber?: string | null;
}

export interface BookingSite {
  organizationId: string;
  slug: string;
  name: string;
  tagline: string;
  heroImage: string;
  accent: string;
  email: string | null;
  phone?: string | null;
  /** Vertens logo (data-URL eller https) fra den publiserte nettsiden. */
  logo?: string | null;
  /** Vertens egne vilkår (organizations.settings.booking_terms). Tom = standardmalen. */
  termsText?: string | null;
  listings: Listing[];
}

export interface CreateDirectBookingInput {
  organizationId: string;
  siteSlug: string;
  listingId: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  guest: { name: string; email: string; phone?: string };
  note?: string;
  /** Beløp i øre, slik gjesten betaler (inkl. mva og avgifter). */
  total: number;
  currency: Currency;
}

export interface DirectBookingRef {
  id: string;
  code: string;
}

/**
 * Det bookingsiden trenger fra PMS-ets datalag. Implementeres av demo-adapteren i dag, og av det
 * felles datalaget (src/lib/data, getRepo) når det er på plass.
 */
export interface BookingRepo {
  getSite(slug: string): Promise<BookingSite | null>;
  getListing(slug: string, listingId: string): Promise<{ site: BookingSite; listing: Listing } | null>;
  /** Netter som ikke kan bookes (YYYY-MM-DD for natten som starter den dagen), i [from, to). */
  getBlockedNights(listingId: string, from: string, to: string): Promise<string[]>;
  /** Pris per natt i øre, inkl. mva hvis utleier priser slik, for hver natt i [from, to). */
  getNightlyPrices(listingId: string, from: string, to: string): Promise<Record<string, number>>;
  /** Oppretter en ubetalt booking som holder datoene. */
  createPendingBooking(input: CreateDirectBookingInput): Promise<DirectBookingRef>;
  confirmBooking(bookingId: string, paidAmount: number): Promise<void>;
  /** Oppdaterer bare betalt beløp (øre), uten å endre status. Brukes ved delvis refusjon. */
  setPaidAmount(bookingId: string, paidAmount: number): Promise<void>;
  releaseBooking(bookingId: string, reason: string): Promise<void>;
}
