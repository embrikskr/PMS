/**
 * Demo-adapter for direktebooking, bygget på dashboardets demodata (src/lib/app/data).
 * Nye direktebookinger holdes i minnet. Byttes mot det felles datalaget når det finnes.
 */
import { randomUUID } from "node:crypto";
import { bookings, img, nightlyRate, properties } from "@/lib/app/data";
import type { Property } from "@/lib/app/types";
import { toMinor } from "@/lib/billing/money";
import type { Country } from "@/lib/billing/tax";
import { DEMO_ORG_ID } from "@/lib/payments/store";
import { addDaysIso, eachNight } from "./dates";
import type { BookingRepo, BookingSite, CreateDirectBookingInput, DirectBookingRef, Listing } from "./types";

export const DEMO_SITE_SLUG = "nordichosts";

const COUNTRY: Record<Property["country"], Country> = { Norge: "NO", Sverige: "SE", Danmark: "DK" };
/** Kommunenummer for demo-eiendommene (besøksbidrag gjelder Tromsø). */
const MUNICIPALITY: Record<string, string> = {
  Tromsø: "5501",
  Reine: "1874",
  Balestrand: "4645",
  Bergen: "4601",
  Oslo: "0301",
  Trysil: "3421",
  Øyer: "3440",
};

interface Held extends DirectBookingRef {
  listingId: string;
  checkIn: string;
  checkOut: string;
  status: "pending" | "confirmed" | "released";
  input: CreateDirectBookingInput;
  createdAt: number;
}

const g = globalThis as unknown as { __fjordlyDirectBookings?: Map<string, Held> };
const held = (g.__fjordlyDirectBookings ??= new Map());

/** Uten betaling innen dette holdes ikke datoene lenger. */
export const HOLD_MINUTES = 30;

function toListing(p: Property): Listing {
  const country = COUNTRY[p.country];
  let from = Infinity;
  const start = new Date();
  for (let i = 0; i < 60; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    from = Math.min(from, nightlyRate(p, d));
  }
  return {
    id: p.id,
    propertyId: p.id,
    name: p.name,
    type: p.type,
    city: p.city,
    region: p.region,
    country,
    currency: country === "SE" ? "SEK" : country === "DK" ? "DKK" : "NOK",
    municipalityCode: MUNICIPALITY[p.city] ?? null,
    images: p.images.map((id) => img(id, 1600)),
    description: p.description,
    amenities: p.amenities,
    maxGuests: p.maxGuests,
    bedrooms: p.bedrooms,
    beds: p.beds,
    bathrooms: p.bathrooms,
    checkInTime: p.checkInTime,
    checkOutTime: p.checkOutTime,
    minNights: p.type === "Leilighet" ? 2 : 3,
    cleaningFee: toMinor(p.cleaningFee),
    fromPrice: toMinor(from),
    rating: p.reviewCount > 0 ? p.rating : null,
    reviewCount: p.reviewCount,
  };
}

function site(): BookingSite {
  return {
    organizationId: DEMO_ORG_ID,
    slug: DEMO_SITE_SLUG,
    name: "Nordic Hosts",
    tagline: "Hytter og leiligheter fra Lofoten til Stockholm. Book direkte og få beste pris.",
    heroImage: img("1506974210756-8e1b8985d348", 2000),
    accent: "#0f3d3e",
    email: "post@nordichosts.example",
    listings: properties.filter((p) => p.status === "aktiv").map(toListing),
  };
}

function localDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function isoOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const demoBookingRepo: BookingRepo = {
  async getSite(slug) {
    return slug === DEMO_SITE_SLUG ? site() : null;
  },
  async getListing(slug, listingId) {
    const s = await this.getSite(slug);
    const listing = s?.listings.find((l) => l.id === listingId);
    return s && listing ? { site: s, listing } : null;
  },
  async getBlockedNights(listingId, from, to) {
    const blocked = new Set<string>();
    for (const b of bookings) {
      if (b.propertyId !== listingId || b.status === "avbestilt") continue;
      for (const n of eachNight(isoOf(b.checkIn), isoOf(b.checkOut))) if (n >= from && n < to) blocked.add(n);
    }
    const cutoff = Date.now() - HOLD_MINUTES * 60_000;
    for (const h of held.values()) {
      if (h.listingId !== listingId || h.status === "released") continue;
      if (h.status === "pending" && h.createdAt < cutoff) continue;
      for (const n of eachNight(h.checkIn, h.checkOut)) if (n >= from && n < to) blocked.add(n);
    }
    return [...blocked].sort();
  },
  async getNightlyPrices(listingId, from, to) {
    const p = properties.find((x) => x.id === listingId);
    if (!p) return {};
    const out: Record<string, number> = {};
    for (let d = from; d < to; d = addDaysIso(d, 1)) out[d] = toMinor(nightlyRate(p, localDate(d)));
    return out;
  },
  async createPendingBooking(input) {
    const id = randomUUID();
    const code = `FJ-${id.slice(0, 6).toUpperCase()}`;
    held.set(id, {
      id,
      code,
      listingId: input.listingId,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      status: "pending",
      input,
      createdAt: Date.now(),
    });
    return { id, code };
  },
  async confirmBooking(bookingId) {
    const h = held.get(bookingId);
    if (h) h.status = "confirmed";
  },
  async releaseBooking(bookingId) {
    const h = held.get(bookingId);
    if (h && h.status === "pending") h.status = "released";
  },
};

/** For tester. */
export function _demoHeld() {
  return held;
}
