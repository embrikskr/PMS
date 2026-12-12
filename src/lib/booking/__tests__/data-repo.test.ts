import { describe, expect, it } from "vitest";
import { createDataBookingRepo, type PublicRepoLike } from "../data-repo";

const property = {
  id: "prop-1",
  name: "Testhytta",
  type: "Hytte",
  city: "Tromsø",
  region: "Troms",
  country: "Norge",
  bedrooms: 2,
  beds: 3,
  bathrooms: 1,
  maxGuests: 4,
  cleaningFee: 800,
  images: ["1449158743715-0a90ebb6d2d8", "https://example.com/a.jpg"],
  rating: 4.9,
  reviewCount: 12,
  amenities: ["Peis"],
  checkInTime: "15:00",
  checkOutTime: "11:00",
  description: "Fin hytte",
  municipalityCode: "5501",
};

function fake() {
  const calls: { method: string; args: unknown[] }[] = [];
  const repo: PublicRepoLike = {
    async getOrg(slug) {
      return slug === "pia" ? { id: "org-1", name: "Pia Utleie", slug: "pia", currency: "NOK", settings: { booking_accent: "#123456" } } : null;
    },
    async getPublicListings() {
      return [{ property, organizationId: "org-1", orgName: "Pia Utleie" }];
    },
    async getPublicListing() {
      return { property, organizationId: "org-1", orgName: "Pia Utleie" };
    },
    async busyNights() {
      return ["2027-03-02"];
    },
    async getNightlyPrices(_id, from) {
      const start = from.getDate();
      return [0, 1, 2, 3].map((i) => ({
        date: `2027-03-0${start + i}`,
        price: 1500 + i * 100,
        minStay: 2,
        closed: i === 3,
      }));
    },
    async createBooking(slug, input) {
      calls.push({ method: "createBooking", args: [slug, input] });
      return { id: "b-1", code: "FJ-1" };
    },
    async updateBooking(id, patch) {
      calls.push({ method: "updateBooking", args: [id, patch] });
      return {};
    },
    async cancelBooking(id, reason) {
      calls.push({ method: "cancelBooking", args: [id, reason] });
      return {};
    },
  };
  return { repo, calls };
}

describe("adapter mot felles datalag", () => {
  it("mapper org og eiendom til bookingside", async () => {
    const { repo } = fake();
    const r = createDataBookingRepo(repo);
    const site = await r.getSite("pia");
    expect(site?.accent).toBe("#123456");
    const l = site!.listings[0];
    expect(l).toMatchObject({ id: "prop-1", country: "NO", currency: "NOK", municipalityCode: "5501", cleaningFee: 800_00, minNights: 2 });
    expect(l.images[0]).toContain("images.unsplash.com/photo-1449158743715");
    expect(l.images[1]).toBe("https://example.com/a.jpg");
    expect(await r.getSite("finnes-ikke")).toBeNull();
  });

  it("slår sammen opptatte og stengte netter, og priser i øre", async () => {
    const r = createDataBookingRepo(fake().repo);
    expect(await r.getBlockedNights("prop-1", "2027-03-01", "2027-03-05")).toEqual(["2027-03-02", "2027-03-04"]);
    expect(await r.getNightlyPrices("prop-1", "2027-03-01", "2027-03-05")).toEqual({
      "2027-03-01": 1500_00,
      "2027-03-02": 1600_00,
      "2027-03-03": 1700_00,
    });
  });

  it("lager forespørsel, bekrefter med innbetalt i kroner og avbestiller", async () => {
    const { repo, calls } = fake();
    const r = createDataBookingRepo(repo);
    const ref = await r.createPendingBooking({
      organizationId: "org-1",
      siteSlug: "pia",
      listingId: "prop-1",
      checkIn: "2027-03-01",
      checkOut: "2027-03-03",
      adults: 2,
      children: 0,
      guest: { name: "Ola", email: "ola@example.no" },
      total: 3900_00,
      currency: "NOK",
    });
    expect(ref).toEqual({ id: "b-1", code: "FJ-1" });
    expect(calls[0].args[1]).toMatchObject({ status: "forespørsel", channel: "direct", source: "website", amounts: { total: 3900, paid: 0 } });
    await r.confirmBooking("b-1", 3900_00);
    expect(calls[1]).toEqual({ method: "updateBooking", args: ["b-1", { status: "bekreftet", paid: 3900 }] });
    await r.releaseBooking("b-1", "utløpt");
    expect(calls[2].method).toBe("cancelBooking");
  });
});
