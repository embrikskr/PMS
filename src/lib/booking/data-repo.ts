/**
 * Adapter fra det felles datalaget (getPublicRepo() i src/lib/data) til BookingRepo.
 * Typene under speiler PublicRepo strukturelt, så denne filen kompilerer uavhengig av datalaget;
 * koble inn i index.ts med createDataBookingRepo(getPublicRepo()).
 */
import { toMinor, toMajor, type Currency } from "@/lib/billing/money";
import type { Country } from "@/lib/billing/tax";
import { DEMO_ORG_ID } from "@/lib/payments/store";
import { municipalityFromCity } from "./municipality";
import { addDaysIso, eachNight, todayIso } from "./dates";
import { listReleasableHolds } from "./holds";
import type { BookingRepo, BookingSite, Listing } from "./types";

interface DLProperty {
  id: string;
  name: string;
  type: string;
  city: string;
  region: string;
  country: "Norge" | "Sverige" | "Danmark" | string;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  maxGuests: number;
  cleaningFee: number;
  images: string[];
  rating: number;
  reviewCount: number;
  amenities: string[];
  checkInTime: string;
  checkOutTime: string;
  description: string;
  municipalityCode?: string | null;
  minNights?: number;
  address?: string | null;
  houseRules?: string | null;
  registrationNumber?: string | null;
}

export interface PublicRepoLike {
  getOrg(orgSlug: string): Promise<{ id: string; name: string; slug: string; currency: string; settings: Record<string, unknown> } | null>;
  getPublicListings(orgSlug: string): Promise<{ property: DLProperty; organizationId: string; orgName: string }[]>;
  getPublicListing(orgSlug: string, propertyId: string): Promise<{ property: DLProperty; organizationId: string; orgName: string } | null>;
  busyNights(propertyId: string, from: Date, to: Date): Promise<string[]>;
  getNightlyPrices(propertyId: string, from: Date, to: Date): Promise<{ date: string; price: number; minStay: number; closed: boolean }[]>;
  createBooking(
    orgSlug: string,
    input: {
      propertyId: string;
      checkIn: string;
      checkOut: string;
      guest: { name: string; email?: string; phone?: string };
      adults: number;
      children?: number;
      channel?: "direct";
      source?: "website";
      status?: "forespørsel";
      amounts?: { total?: number; paid?: number };
      notes?: string;
    },
  ): Promise<{ id: string; code: string }>;
  updateBooking(bookingId: string, patch: { status?: "bekreftet"; paid?: number }): Promise<unknown>;
  cancelBooking(bookingId: string, reason?: string): Promise<unknown>;
}

const COUNTRY: Record<string, Country> = { Norge: "NO", Sverige: "SE", Danmark: "DK", Finland: "FI", NO: "NO", SE: "SE", DK: "DK", FI: "FI" };
const CURRENCY: Record<Country, Currency> = { NO: "NOK", SE: "SEK", DK: "DKK", FI: "EUR" };

const localDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const image = (ref: string) => (ref.startsWith("http") ? ref : `https://images.unsplash.com/photo-${ref}?auto=format&fit=crop&w=1600&q=70`);

export function createDataBookingRepo(repo: PublicRepoLike): BookingRepo {
  async function toListing(p: DLProperty): Promise<Listing> {
    const country = COUNTRY[p.country] ?? "NO";
    const from = todayIso();
    const prices = await repo.getNightlyPrices(p.id, localDate(from), localDate(addDaysIso(from, 60))).catch(() => []);
    const open = prices.filter((x) => !x.closed && x.price > 0).map((x) => x.price);
    return {
      id: p.id,
      propertyId: p.id,
      name: p.name,
      type: p.type,
      city: p.city,
      region: p.region,
      country,
      currency: CURRENCY[country],
      municipalityCode: p.municipalityCode ?? municipalityFromCity(p.city),
      images: p.images.map(image),
      description: p.description,
      amenities: p.amenities ?? [],
      maxGuests: p.maxGuests,
      bedrooms: p.bedrooms,
      beds: p.beds,
      bathrooms: p.bathrooms,
      checkInTime: p.checkInTime,
      checkOutTime: p.checkOutTime,
      minNights: p.minNights ?? Math.max(1, Math.min(...prices.map((x) => x.minStay || 1), 30)),
      cleaningFee: toMinor(p.cleaningFee),
      fromPrice: toMinor(open.length ? Math.min(...open) : 0),
      rating: p.reviewCount > 0 ? p.rating : null,
      reviewCount: p.reviewCount,
      address: p.address ?? null,
      houseRules: p.houseRules ?? null,
      registrationNumber: p.registrationNumber?.trim() || null,
    };
  }

  async function site(slug: string): Promise<BookingSite | null> {
    const org = await repo.getOrg(slug);
    if (!org) return null;
    const listings = await Promise.all((await repo.getPublicListings(slug)).map((l) => toListing(l.property)));
    const s = org.settings as Record<string, string | undefined>;
    // Navn, logo og kontakt fra den publiserte nettsiden når den finnes.
    const web = ((org.settings.website as { published?: Record<string, unknown> | null } | undefined)?.published ?? {}) as Record<string, unknown>;
    const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
    return {
      organizationId: org.id === "demo" ? DEMO_ORG_ID : org.id,
      slug: org.slug,
      name: str(s.booking_title) ?? str(web.name) ?? org.name,
      tagline: s.booking_tagline ?? "Book direkte og få beste pris.",
      heroImage: s.booking_hero ?? listings[0]?.images[0] ?? "",
      accent: str(s.booking_accent) ?? str(web.primary) ?? "#1c6978",
      email: str(s.booking_email) ?? str(web.email),
      phone: str(web.phone),
      logo: str(web.logo),
      termsText: str(s.booking_terms),
      listings,
    };
  }

  return {
    getSite: site,
    async getListing(slug, listingId) {
      const s = await site(slug);
      const listing = s?.listings.find((l) => l.id === listingId);
      return s && listing ? { site: s, listing } : null;
    },
    async getBlockedNights(listingId, from, to) {
      const [busy, prices, expired] = await Promise.all([
        repo.busyNights(listingId, localDate(from), localDate(to)),
        repo.getNightlyPrices(listingId, localDate(from), localDate(to)),
        // Utløpte, ubetalte hold som ennå ikke er ryddet skal aldri blokkere.
        listReleasableHolds(new Date(), listingId).catch(() => []),
      ]);
      const blocked = new Set(busy);
      for (const h of expired) for (const n of eachNight(h.checkIn, h.checkOut)) blocked.delete(n);
      for (const p of prices) if (p.closed) blocked.add(p.date);
      return [...blocked].filter((d) => d >= from && d < to).sort();
    },
    async getNightlyPrices(listingId, from, to) {
      const out: Record<string, number> = {};
      for (const p of await repo.getNightlyPrices(listingId, localDate(from), localDate(to))) {
        if (!p.closed && p.price > 0 && p.date >= from && p.date < to) out[p.date] = toMinor(p.price);
      }
      return out;
    },
    async createPendingBooking(input) {
      const res = await repo.createBooking(input.siteSlug, {
        propertyId: input.listingId,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
        guest: input.guest,
        adults: input.adults,
        children: input.children,
        channel: "direct",
        source: "website",
        status: "forespørsel",
        amounts: { total: toMajor(input.total), paid: 0 },
        notes: input.note,
      });
      return { id: res.id, code: res.code };
    },
    async confirmBooking(bookingId, paidAmount) {
      await repo.updateBooking(bookingId, { status: "bekreftet", paid: toMajor(paidAmount) });
    },
    async setPaidAmount(bookingId, paidAmount) {
      await repo.updateBooking(bookingId, { paid: toMajor(paidAmount) });
    },
    async releaseBooking(bookingId, reason) {
      await repo.cancelBooking(bookingId, reason);
    },
  };
}
