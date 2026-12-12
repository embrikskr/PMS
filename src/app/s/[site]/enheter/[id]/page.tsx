import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bath, BedDouble, Check, Clock, DoorOpen, MapPin, Star, Users } from "lucide-react";
import { loadSite } from "@/lib/site/load";
import { headingFont } from "@/components/site/theme";
import { Img } from "@/components/booking/Img";
import { BookingWidget } from "@/components/booking/BookingWidget";

export async function generateMetadata({ params }: { params: Promise<{ site: string; id: string }> }) {
  const { site, id } = await params;
  const s = await loadSite(site);
  const l = s?.listings.find((x) => x.id === id);
  return s && l ? { title: { absolute: `${l.name} · ${s.config.name}` }, description: l.description.slice(0, 160) } : {};
}

export default async function UnitPage({
  params,
  searchParams,
}: {
  params: Promise<{ site: string; id: string }>;
  searchParams: Promise<{ inn?: string; ut?: string; gjester?: string }>;
}) {
  const { site, id } = await params;
  const s = await loadSite(site);
  const l = s?.listings.find((x) => x.id === id);
  if (!s || !l) notFound();
  const sp = await searchParams;
  const { config: c, base, t } = s;
  const h = headingFont(c);
  const rounded = c.template === "studio" ? "rounded-md" : c.template === "kveld" ? "rounded-none" : "rounded-3xl";

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <Link href={`${base}/enheter`} className="inline-flex items-center gap-1 text-sm text-[var(--muted)] hover:text-[var(--fg)]">
        <ArrowLeft className="h-4 w-4" /> {t.back}
      </Link>
      <h1 className={`mt-3 text-3xl sm:text-5xl ${h}`}>{l.name}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-4 text-sm text-[var(--muted)]">
        <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{l.city}, {l.region}</span>
        {l.rating && <span className="flex items-center gap-1"><Star className="h-4 w-4 fill-[var(--a)] text-[var(--a)]" />{l.rating.toFixed(2)} · {t.reviews(l.reviewCount)}</span>}
      </p>

      <div className={`mt-6 grid gap-2 overflow-hidden ${rounded} sm:h-[440px] sm:grid-cols-[2fr_1fr] sm:grid-rows-2`}>
        <Img src={l.images[0]} alt={l.name} className="h-64 w-full sm:row-span-2 sm:h-full" />
        {l.images.slice(1, 3).map((src, i) => (
          <Img key={i} src={src} alt={`${l.name} ${i + 2}`} className="hidden h-full w-full sm:block" />
        ))}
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
          </ul>
        </div>
        <div className="text-[#15171a]">
          <BookingWidget
            slug={s.site.slug}
            listing={{ id: l.id, currency: l.currency, maxGuests: l.maxGuests, minNights: l.minNights }}
            accent={c.template === "kveld" ? "#15171a" : c.primary}
            defaults={{ checkIn: sp.inn ?? "", checkOut: sp.ut ?? "", guests: Math.min(l.maxGuests, Math.max(1, Number(sp.gjester) || 2)) }}
          />
        </div>
      </div>
    </main>
  );
}
