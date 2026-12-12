import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bath, BedDouble, Check, Clock, DoorOpen, MapPin, Star, Users } from "lucide-react";
import { getBookingRepo } from "@/lib/booking";
import { Img } from "../Img";
import { BookingWidget } from "./BookingWidget";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string; listingId: string }> }) {
  const { slug, listingId } = await params;
  const found = await getBookingRepo().getListing(slug, listingId);
  return found ? { title: `${found.listing.name} · ${found.site.name}`, description: found.listing.description.slice(0, 160) } : {};
}

export default async function ListingPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; listingId: string }>;
  searchParams: Promise<{ inn?: string; ut?: string; gjester?: string }>;
}) {
  const { slug, listingId } = await params;
  const sp = await searchParams;
  const found = await getBookingRepo().getListing(slug, listingId);
  if (!found) notFound();
  const { site, listing: l } = found;

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <Link href={`/book/${site.slug}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Alle steder
      </Link>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-fjord-900 sm:text-4xl">{l.name}</h1>
      <p className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted">
        <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{l.city}, {l.region}</span>
        {l.rating && (
          <span className="flex items-center gap-1"><Star className="h-4 w-4 fill-current" style={{ color: site.accent }} />{l.rating.toFixed(2)} · {l.reviewCount} omtaler</span>
        )}
      </p>

      <div className="mt-5 grid gap-2 overflow-hidden rounded-3xl sm:h-[420px] sm:grid-cols-[2fr_1fr] sm:grid-rows-2">
        <Img src={l.images[0]} alt={l.name} className="h-64 w-full sm:row-span-2 sm:h-full" />
        {l.images.slice(1, 3).map((src, i) => (
          <Img key={i} src={src} alt={`${l.name} ${i + 2}`} className="hidden h-full w-full sm:block" />
        ))}
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_400px]">
        <div>
          <div className="flex flex-wrap gap-6 border-b border-sand-200 pb-6 text-sm">
            <span className="flex items-center gap-2"><Users className="h-5 w-5 text-fjord-400" />{l.maxGuests} gjester</span>
            <span className="flex items-center gap-2"><DoorOpen className="h-5 w-5 text-fjord-400" />{l.bedrooms} soverom</span>
            <span className="flex items-center gap-2"><BedDouble className="h-5 w-5 text-fjord-400" />{l.beds} senger</span>
            <span className="flex items-center gap-2"><Bath className="h-5 w-5 text-fjord-400" />{l.bathrooms} bad</span>
          </div>
          <p className="mt-6 whitespace-pre-line leading-relaxed text-ink">{l.description}</p>
          {l.amenities.length > 0 && (
            <>
              <h2 className="mt-8 font-display text-xl font-semibold text-fjord-900">Dette får du</h2>
              <ul className="mt-3 grid grid-cols-2 gap-2 text-sm">
                {l.amenities.map((a) => (
                  <li key={a} className="flex items-center gap-2"><Check className="h-4 w-4 text-fjord-500" />{a}</li>
                ))}
              </ul>
            </>
          )}
          <h2 className="mt-8 font-display text-xl font-semibold text-fjord-900">Praktisk</h2>
          <ul className="mt-3 space-y-1 text-sm text-muted">
            <li className="flex items-center gap-2"><Clock className="h-4 w-4" />Innsjekk fra {l.checkInTime}, utsjekk innen {l.checkOutTime}</li>
            <li>Minst {l.minNights} netter</li>
            <li>Prisene inkluderer mva og rengjøring. Eventuelt besøksbidrag til kommunen vises før du betaler.</li>
          </ul>
        </div>
        <BookingWidget
          slug={site.slug}
          listing={{ id: l.id, currency: l.currency, maxGuests: l.maxGuests, minNights: l.minNights }}
          accent={site.accent}
          defaults={{ checkIn: sp.inn ?? "", checkOut: sp.ut ?? "", guests: Math.min(l.maxGuests, Math.max(1, Number(sp.gjester) || 2)) }}
        />
      </div>
    </main>
  );
}
