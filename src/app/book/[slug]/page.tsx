import Link from "next/link";
import { notFound } from "next/navigation";
import { BedDouble, MapPin, Star, Users } from "lucide-react";
import { formatMoney } from "@/lib/billing/money";
import { getBookingRepo } from "@/lib/booking";
import { Img } from "./Img";
import { SearchBar } from "./SearchBar";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const site = await getBookingRepo().getSite(slug);
  return site ? { title: `${site.name} · Book direkte`, description: site.tagline } : {};
}

export default async function SitePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ inn?: string; ut?: string; gjester?: string; sted?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const repo = getBookingRepo();
  const site = await repo.getSite(slug);
  if (!site) notFound();
  const guests = Math.max(1, Number(sp.gjester) || 1);
  const place = sp.sted?.toLowerCase().trim() ?? "";

  let listings = site.listings.filter((l) => l.maxGuests >= guests && (!place || `${l.city} ${l.region} ${l.name}`.toLowerCase().includes(place)));
  const dated = sp.inn && sp.ut && sp.ut > sp.inn;
  if (dated) {
    const free = await Promise.all(listings.map(async (l) => (await repo.getBlockedNights(l.id, sp.inn!, sp.ut!)).length === 0));
    listings = listings.filter((_, i) => free[i]);
  }
  const qs = new URLSearchParams({ ...(sp.inn ? { inn: sp.inn } : {}), ...(sp.ut ? { ut: sp.ut } : {}), gjester: String(guests) }).toString();

  return (
    <main>
      <section className="relative">
        <Img src={site.heroImage} alt="" className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-black/10" />
        <div className="relative mx-auto max-w-6xl px-4 pt-24 pb-10 text-white sm:pt-32">
          <h1 className="max-w-2xl font-display text-4xl font-semibold tracking-tight sm:text-5xl">{site.name}</h1>
          <p className="mt-3 max-w-xl text-white/85">{site.tagline}</p>
          <div className="mt-8">
            <SearchBar slug={site.slug} accent={site.accent} defaults={{ inn: sp.inn ?? "", ut: sp.ut ?? "", gjester: String(guests), sted: sp.sted ?? "" }} />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="mb-5 flex items-end justify-between">
          <h2 className="font-display text-2xl font-semibold text-fjord-900">
            {dated ? `${listings.length} ledige steder` : "Alle steder"}
          </h2>
          <span className="text-sm text-muted">Beste pris når du booker direkte</span>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((l) => (
            <Link key={l.id} href={`/book/${site.slug}/${l.id}?${qs}`} className="group">
              <div className="overflow-hidden rounded-2xl">
                <Img src={l.images[0]} alt={l.name} className="aspect-[4/3] w-full transition duration-300 group-hover:scale-[1.03]" />
              </div>
              <div className="mt-3 flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-ink">{l.name}</h3>
                  <p className="flex items-center gap-1 text-sm text-muted"><MapPin className="h-3.5 w-3.5" />{l.city}, {l.region}</p>
                </div>
                {l.rating && (
                  <span className="flex items-center gap-1 text-sm"><Star className="h-3.5 w-3.5 fill-current" style={{ color: site.accent }} />{l.rating.toFixed(2)}</span>
                )}
              </div>
              <p className="mt-1 flex items-center gap-3 text-xs text-muted">
                <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{l.maxGuests} gjester</span>
                <span className="flex items-center gap-1"><BedDouble className="h-3.5 w-3.5" />{l.bedrooms} soverom</span>
              </p>
              <p className="mt-2 text-sm">
                Fra <span className="font-semibold">{formatMoney(l.fromPrice, l.currency)}</span> <span className="text-muted">per natt</span>
              </p>
            </Link>
          ))}
        </div>
        {listings.length === 0 && (
          <p className="rounded-2xl bg-white p-10 text-center text-muted">Ingen ledige steder som passer søket. Prøv andre datoer.</p>
        )}
      </section>
    </main>
  );
}
