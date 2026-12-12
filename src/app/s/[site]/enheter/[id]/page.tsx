import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bath, BedDouble, Check, Clock, DoorOpen, ExternalLink, MapPin, Star, Users } from "lucide-react";
import { getPublicRepo } from "@/lib/data";
import { loadSite } from "@/lib/site/load";
import { jsonLdString, listingJsonLd, siteMetadata } from "@/lib/site/seo";
import { headingFont } from "@/components/site/theme";
import { Gallery } from "@/components/site/Gallery";
import { SiteShell } from "@/components/site/SiteShell";
import { BookingWidget } from "@/components/booking/BookingWidget";
import { bt } from "@/lib/booking/i18n";

type Props = {
  params: Promise<{ site: string; id: string }>;
  searchParams: Promise<{ inn?: string; ut?: string; gjester?: string; lang?: string }>;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { site, id } = await params;
  const s = await loadSite(site, (await searchParams).lang);
  const l = s?.listings.find((x) => x.id === id);
  if (!s || !l) return {};
  return siteMetadata(s, {
    path: `/enheter/${encodeURIComponent(l.id)}`,
    title: `${l.name}, ${l.city} · ${s.config.name}`,
    description: l.description || `${l.name} · ${s.t.guestN(l.maxGuests)} · ${s.t.bedrooms(l.bedrooms)}`,
    image: l.images[0],
  });
}

export default async function UnitPage({ params, searchParams }: Props) {
  const { site, id } = await params;
  const sp = await searchParams;
  const s = await loadSite(site, sp.lang);
  const l = s?.listings.find((x) => x.id === id);
  if (!s || !l) notFound();
  const { config: c, t, href } = s;
  const h = headingFont(c);
  const rounded = c.template === "studio" ? "rounded-md" : c.template === "kveld" ? "rounded-none" : "rounded-3xl";
  // Husreglene ligger på eiendommen i datalaget (ikke i bookingoppføringen).
  const property = (await getPublicRepo().getPublicListing(s.site.slug, l.propertyId).catch(() => null))?.property as { houseRules?: string | null; registrationNumber?: string | null } | undefined;
  const houseRules = property?.houseRules?.trim() ?? "";
  const registrationNumber = property?.registrationNumber?.trim() ?? "";
  const rated = typeof l.rating === "number" && l.reviewCount > 0;
  // Bare omtrentlig posisjon (sted, ikke gateadresse) før gjesten har booket.
  const place = [l.city, l.region].filter(Boolean).join(", ");
  const mapUrl = `https://www.openstreetmap.org/search?query=${encodeURIComponent(place)}`;
  const inn = sp.inn && ISO.test(sp.inn) ? sp.inn : "";
  const ut = sp.ut && ISO.test(sp.ut) && sp.ut > inn ? sp.ut : "";

  return (
    <SiteShell s={s}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(listingJsonLd(s, l)) }} />
      <main className="mx-auto max-w-6xl px-5 py-8">
        <Link href={href("/enheter")} className="inline-flex items-center gap-1 text-sm text-[var(--muted)] hover:text-[var(--fg)]">
          <ArrowLeft className="h-4 w-4" /> {t.back}
        </Link>
        <h1 className={`mt-3 text-3xl sm:text-5xl ${h}`}>{l.name}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-4 text-sm text-[var(--muted)]">
          <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{place}</span>
          {rated && <span className="flex items-center gap-1"><Star className="h-4 w-4 fill-[var(--a)] text-[var(--a)]" />{l.rating!.toFixed(2)} · {t.reviews(l.reviewCount)}</span>}
        </p>

        <div className="mt-6">
          <Gallery images={l.images} name={l.name} rounded={rounded} labels={{ showAll: t.showAllPhotos(l.images.length), showFewer: t.showFewerPhotos, photos: t.photos }} />
        </div>

        <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_400px]">
          <div>
            <div className="flex flex-wrap gap-6 border-b border-[var(--line)] pb-6 text-sm">
              <span className="flex items-center gap-2"><Users className="h-5 w-5 text-[var(--a)]" />{t.guestN(l.maxGuests)}</span>
              <span className="flex items-center gap-2"><DoorOpen className="h-5 w-5 text-[var(--a)]" />{t.bedrooms(l.bedrooms)}</span>
              <span className="flex items-center gap-2"><BedDouble className="h-5 w-5 text-[var(--a)]" />{t.beds(l.beds)}</span>
              <span className="flex items-center gap-2"><Bath className="h-5 w-5 text-[var(--a)]" />{t.baths(l.bathrooms)}</span>
            </div>
            <p className="mt-6 whitespace-pre-line leading-relaxed">{l.description}</p>
            {l.amenities.length > 0 && (
              <>
                <h2 className={`mt-10 text-2xl ${h}`}>{t.amenities}</h2>
                <ul className="mt-4 grid grid-cols-2 gap-2 text-sm">
                  {l.amenities.map((a) => (
                    <li key={a} className="flex items-center gap-2"><Check className="h-4 w-4 text-[var(--a)]" />{a}</li>
                  ))}
                </ul>
              </>
            )}
            <h2 className={`mt-10 text-2xl ${h}`}>{t.practical}</h2>
            <ul className="mt-4 space-y-1.5 text-sm text-[var(--muted)]">
              <li className="flex items-center gap-2"><Clock className="h-4 w-4" />{t.times(l.checkInTime, l.checkOutTime)}</li>
              <li>{t.minNights(l.minNights)}</li>
              <li>{t.priceNote}</li>
              {registrationNumber && <li>{bt(s.lang).registrationNo}: {registrationNumber}</li>}
            </ul>
            {houseRules && (
              <>
                <h2 className={`mt-10 text-2xl ${h}`}>{t.houseRules}</h2>
                <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[var(--muted)]">{houseRules}</p>
              </>
            )}
            {place && (
              <>
                <h2 className={`mt-10 text-2xl ${h}`}>{t.location}</h2>
                <p className="mt-4 flex items-center gap-2 text-sm"><MapPin className="h-4 w-4 text-[var(--a)]" />{place}</p>
                <p className="mt-1.5 text-sm text-[var(--muted)]">{t.approxLocation}</p>
                <a href={mapUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--p)] hover:underline">
                  {t.viewMap}<ExternalLink className="h-3.5 w-3.5" />
                </a>
              </>
            )}
          </div>
          <div className="text-[#15171a]">
            <BookingWidget
              slug={s.site.slug}
              lang={s.lang}
              listing={{ id: l.id, currency: l.currency, maxGuests: l.maxGuests, minNights: l.minNights }}
              accent={c.template === "kveld" ? "#15171a" : c.primary}
              defaults={{ checkIn: inn, checkOut: ut, guests: Math.min(l.maxGuests, Math.max(1, Math.floor(Number(sp.gjester)) || 2)) }}
            />
          </div>
        </div>
      </main>
    </SiteShell>
  );
}
