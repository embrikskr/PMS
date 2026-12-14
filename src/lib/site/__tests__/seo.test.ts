import { describe, expect, it } from "vitest";
import type { Listing } from "@/lib/booking/types";
import { defaultSiteConfig } from "../config";
import { RateLimiter, checkContactInput } from "../contact";
import { fitWithin, sniffImageType } from "../images";
import { buildRobotsTxt, buildSitemapXml, businessJsonLd, jsonLdString, languageAlternates, listingJsonLd, pageUrl, siteMetadata, type SeoSite } from "../seo";

const listing: Listing = {
  id: "p1", propertyId: "p1", name: "Fjordhytta", type: "hytte", city: "Svolvær", region: "Nordland", country: "NO", currency: "NOK",
  municipalityCode: null, images: ["https://images.unsplash.com/photo-1?w=1600"], description: "Hytte ved sjøen", amenities: ["Badstue"],
  maxGuests: 6, bedrooms: 3, beds: 4, bathrooms: 1, checkInTime: "15:00", checkOutTime: "11:00", minNights: 2, cleaningFee: 0,
  fromPrice: 189000, rating: null, reviewCount: 0,
};
const site: SeoSite = { config: { ...defaultSiteConfig({ name: "Nordic Hosts AS" }), email: "post@nordichosts.no" }, origin: "https://book.nordichosts.no", lang: "nb", published: true, preview: false, listings: [listing] };

describe("søkemotorer", () => {
  it("canonical og hreflang peker til vertens egen adresse", () => {
    expect(pageUrl(site, "/enheter")).toBe("https://book.nordichosts.no/enheter");
    expect(pageUrl(site, "/enheter", "de")).toBe("https://book.nordichosts.no/enheter?lang=de");
    const alt = languageAlternates(site, "");
    expect(Object.keys(alt).sort()).toEqual(["da", "de", "en", "fi", "nb", "sv", "x-default"]);
    expect(alt.nb).toBe("https://book.nordichosts.no");
    expect(alt["x-default"]).toBe("https://book.nordichosts.no");
  });

  it("publisert side kan indekseres, forhåndsvisning og upublisert kan ikke", () => {
    const m = siteMetadata({ ...site, lang: "en" }, { path: "/kontakt", title: "Kontakt" });
    expect(m.alternates?.canonical).toBe("https://book.nordichosts.no/kontakt?lang=en");
    expect(m.robots).toEqual({ index: true, follow: true });
    expect(siteMetadata({ ...site, preview: true }, { title: "x" }).robots).toEqual({ index: false, follow: false });
    expect(siteMetadata({ ...site, published: false }, { title: "x" }).robots).toEqual({ index: false, follow: false });
  });

  it("sitemap viser vertens sider og skjuler avslåtte", () => {
    const xml = buildSitemapXml(site, "2026-12-13T10:00:00Z");
    expect(xml).toContain("<loc>https://book.nordichosts.no</loc>");
    expect(xml).toContain("<loc>https://book.nordichosts.no/enheter/p1</loc>");
    expect(xml).toContain('hreflang="de" href="https://book.nordichosts.no/enheter/p1?lang=de"');
    expect(xml).toContain("<lastmod>2026-12-13</lastmod>");
    expect(xml).not.toContain("northyhost.com");
    expect(buildSitemapXml({ ...site, config: { ...site.config, showAbout: false, showContact: false } })).not.toMatch(/om-oss|kontakt/);
  });

  it("robots.txt stenger upubliserte sider", () => {
    expect(buildRobotsTxt(site)).toContain("Sitemap: https://book.nordichosts.no/sitemap.xml");
    expect(buildRobotsTxt({ ...site, published: false })).toBe("User-agent: *\nDisallow: /\n");
    expect(buildRobotsTxt({ ...site, preview: true })).toBe("User-agent: *\nDisallow: /\n");
  });

  it("strukturerte data: aggregateRating bare med ekte anmeldelser", () => {
    const none = listingJsonLd(site, listing);
    expect(none["@type"]).toBe("VacationRental");
    expect(none).not.toHaveProperty("aggregateRating");
    expect(none.offers).toMatchObject({ price: "1890.00", priceCurrency: "NOK" });
    expect(none.containsPlace).toMatchObject({ numberOfBedrooms: 3, occupancy: { value: 6 } });
    expect(listingJsonLd(site, { ...listing, rating: 4.8, reviewCount: 0 })).not.toHaveProperty("aggregateRating");
    expect(listingJsonLd(site, { ...listing, rating: 4.8, reviewCount: 12 }).aggregateRating).toMatchObject({ ratingValue: 4.8, reviewCount: 12 });
    expect(businessJsonLd(site)).toMatchObject({ "@type": "LodgingBusiness", name: "Nordic Hosts", email: "post@nordichosts.no" });
    expect(jsonLdString({ a: "</script><script>alert(1)" })).not.toContain("</script>");
  });
});

describe("kontaktskjema", () => {
  const good = { name: "Kari Nordmann", email: "kari@example.org", phone: "", message: "Hei, er hytta ledig i påsken?", trap: "" };
  it("godtar gyldig melding og stopper roboter og mangelfulle skjema", () => {
    expect(checkContactInput(good).ok).toBe(true);
    expect(checkContactInput({ ...good, trap: "http://spam" })).toEqual({ ok: false, reason: "bot" });
    expect(checkContactInput({ ...good, email: "ikke-epost" })).toEqual({ ok: false, reason: "invalid" });
    expect(checkContactInput({ ...good, message: "hei" })).toEqual({ ok: false, reason: "invalid" });
  });
  it("fjerner linjeskift fra navn og e-post (hodeinjeksjon)", () => {
    const r = checkContactInput({ ...good, name: "Kari\r\nBcc: x@y.no" });
    expect(r.ok && r.value.name).toBe("Kari Bcc: x@y.no");
    expect(checkContactInput({ ...good, email: "kari@example.org\nbcc:x@y.no" }).ok).toBe(false);
  });
  it("rate limit slipper gjennom et begrenset antall per vindu", () => {
    const rl = new RateLimiter(2, 1000);
    expect([rl.allow("a", 0), rl.allow("a", 10), rl.allow("a", 20), rl.allow("b", 20)]).toEqual([true, true, false, true]);
    expect(rl.allow("a", 1500)).toBe(true);
  });
});

describe("bilder", () => {
  it("kjenner igjen bildetyper på innholdet", () => {
    expect(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.mime).toBe("image/png");
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.ext).toBe("jpg");
    expect(sniffImageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
  it("skalerer ned uten å endre forholdet, og aldri opp", () => {
    expect(fitWithin(4000, 3000, 2000)).toEqual({ width: 2000, height: 1500 });
    expect(fitWithin(800, 600, 2000)).toEqual({ width: 800, height: 600 });
  });
});
