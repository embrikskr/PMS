import { notFound } from "next/navigation";
import { getBookingRepo } from "@/lib/booking";
import { loadSite } from "@/lib/site/load";
import { headingFont } from "@/components/site/theme";
import { SearchForm } from "@/components/site/SearchForm";
import { UnitCard } from "@/components/site/UnitCard";

export default async function UnitsPage({
  params,
  searchParams,
}: {
  params: Promise<{ site: string }>;
  searchParams: Promise<{ inn?: string; ut?: string; gjester?: string; sted?: string }>;
}) {
  const s = await loadSite((await params).site);
  if (!s) notFound();
  const sp = await searchParams;
  const { config: c, base, t } = s;
  const guests = Math.max(1, Number(sp.gjester) || 1);
  const place = sp.sted?.toLowerCase().trim() ?? "";
  const dated = !!(sp.inn && sp.ut && sp.ut > sp.inn);

  let listings = s.listings.filter((l) => l.maxGuests >= guests && (!place || `${l.city} ${l.region} ${l.name}`.toLowerCase().includes(place)));
  if (dated) {
    const repo = getBookingRepo();
    const free = await Promise.all(listings.map(async (l) => (await repo.getBlockedNights(l.id, sp.inn!, sp.ut!)).length === 0));
    listings = listings.filter((_, i) => free[i]);
  }
  const qs = new URLSearchParams({ ...(sp.inn ? { inn: sp.inn } : {}), ...(sp.ut ? { ut: sp.ut } : {}), gjester: String(guests) }).toString();
  const rounded = c.template === "studio" ? "rounded-md" : c.template === "kveld" ? "rounded-none" : "rounded-2xl";
  const cities = new Set(s.listings.map((l) => l.city));

  return (
    <main className="mx-auto max-w-6xl px-5 pt-10">
      <h1 className={`text-4xl ${headingFont(c)}`}>{dated ? t.available(listings.length) : t.allPlaces}</h1>
      <div className="mt-6">
        <SearchForm
          action={`${base}/enheter`}
          t={{ where: t.where, checkIn: t.checkIn, checkOut: t.checkOut, guests: t.guests, search: t.search }}
          showPlace={cities.size > 1}
          guestLabels={Array.from({ length: Math.max(2, ...s.listings.map((l) => l.maxGuests)) }, (_, i) => t.guestN(i + 1))}
          defaults={{ inn: sp.inn ?? "", ut: sp.ut ?? "", gjester: String(guests), sted: sp.sted ?? "" }}
          compact
        />
      </div>
      <div className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {listings.map((l) => (
          <UnitCard key={l.id} l={l} href={`${base}/enheter/${l.id}?${qs}`} t={t} rounded={rounded} />
        ))}
      </div>
      {listings.length === 0 && <p className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-10 text-center text-[var(--muted)]">{t.noneFree}</p>}
    </main>
  );
}
