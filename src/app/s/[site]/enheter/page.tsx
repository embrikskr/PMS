import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBookingRepo } from "@/lib/booking";
import { loadSite } from "@/lib/site/load";
import { siteMetadata } from "@/lib/site/seo";
import { headingFont } from "@/components/site/theme";
import { SearchForm } from "@/components/site/SearchForm";
import { SiteShell } from "@/components/site/SiteShell";
import { UnitCard } from "@/components/site/UnitCard";

type Props = {
  params: Promise<{ site: string }>;
  searchParams: Promise<{ inn?: string; ut?: string; gjester?: string; sted?: string; lang?: string }>;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const s = await loadSite((await params).site, (await searchParams).lang);
  if (!s) return {};
  return siteMetadata(s, { path: "/enheter", title: `${s.t.allPlaces} · ${s.config.name}`, description: s.config.seoDescription || s.config.heroSubtitle, image: s.config.heroImage });
}

export default async function UnitsPage({ params, searchParams }: Props) {
  const sp = await searchParams;
  const s = await loadSite((await params).site, sp.lang);
  if (!s) notFound();
  const { config: c, t, href } = s;
  const guests = Math.max(1, Math.min(50, Math.floor(Number(sp.gjester)) || 1));
  const place = sp.sted?.toLowerCase().trim() ?? "";
  const inn = sp.inn && ISO.test(sp.inn) ? sp.inn : "";
  const ut = sp.ut && ISO.test(sp.ut) ? sp.ut : "";
  const dated = !!(inn && ut && ut > inn);

  let listings = s.listings.filter((l) => l.maxGuests >= guests && (!place || `${l.city} ${l.region} ${l.name}`.toLowerCase().includes(place)));
  if (dated) {
    const repo = getBookingRepo();
    const free = await Promise.all(listings.map(async (l) => (await repo.getBlockedNights(l.id, inn, ut)).length === 0));
    listings = listings.filter((_, i) => free[i]);
  }
  const rounded = c.template === "studio" ? "rounded-md" : c.template === "kveld" ? "rounded-none" : "rounded-2xl";
  const cities = new Set(s.listings.map((l) => l.city));

  return (
    <SiteShell s={s}>
      <main className="mx-auto max-w-6xl px-5 pt-10">
        <h1 className={`text-4xl ${headingFont(c)}`}>{dated ? t.available(listings.length) : t.allPlaces}</h1>
        <div className="mt-6">
          <SearchForm
            action={`${s.base}/enheter`}
            lang={s.langInUrl ? s.lang : undefined}
            t={{ where: t.where, checkIn: t.checkIn, checkOut: t.checkOut, guests: t.guests, search: t.search }}
            showPlace={cities.size > 1}
            guestLabels={Array.from({ length: Math.max(2, ...s.listings.map((l) => l.maxGuests)) }, (_, i) => t.guestN(i + 1))}
            defaults={{ inn, ut, gjester: String(guests), sted: sp.sted ?? "" }}
            compact
          />
        </div>
        <div className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((l) => (
            <UnitCard key={l.id} l={l} href={href(`/enheter/${l.id}`, { inn: inn || undefined, ut: ut || undefined, gjester: String(guests) })} t={t} rounded={rounded} />
          ))}
        </div>
        {listings.length === 0 && <p className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-10 text-center text-[var(--muted)]">{t.noneFree}</p>}
      </main>
    </SiteShell>
  );
}
