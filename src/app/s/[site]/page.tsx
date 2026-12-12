import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { loadSite } from "@/lib/site/load";
import { imageUrl } from "@/lib/site/config";
import { headingFont } from "@/components/site/theme";
import { SearchForm } from "@/components/site/SearchForm";
import { UnitCard } from "@/components/site/UnitCard";
import { Img } from "@/components/booking/Img";

export default async function SiteHome({ params }: { params: Promise<{ site: string }> }) {
  const s = await loadSite((await params).site);
  if (!s) notFound();
  const { config: c, base, t, listings } = s;
  const h = headingFont(c);
  const hero = imageUrl(c.heroImage);
  const cities = new Set(listings.map((l) => l.city));
  const maxGuests = Math.max(2, ...listings.map((l) => l.maxGuests));
  const search = <SearchForm action={`${base}/enheter`} t={{ where: t.where, checkIn: t.checkIn, checkOut: t.checkOut, guests: t.guests, search: t.search }} showPlace={cities.size > 1} guestLabels={Array.from({ length: maxGuests }, (_, i) => t.guestN(i + 1))} />;
  const rounded = c.template === "studio" ? "rounded-md" : c.template === "kveld" ? "rounded-none" : "rounded-2xl";
  const highlights = c.highlights.filter(Boolean);

  return (
    <main>
      {c.template === "studio" ? (
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-10 pb-6 lg:grid-cols-[1fr_1.1fr] lg:pt-16">
          <div>
            <h1 className={`text-4xl leading-[1.05] sm:text-6xl ${h}`}>{c.heroTitle}</h1>
            <p className="mt-5 max-w-md text-lg text-[var(--muted)]">{c.heroSubtitle}</p>
          </div>
          <Img src={hero} alt="" className="aspect-[4/3] w-full rounded-md" />
          <div className="lg:col-span-2">{search}</div>
        </section>
      ) : c.template === "kveld" ? (
        <section className="relative">
          <Img src={hero} alt="" className="absolute inset-0 h-full w-full" />
          <div className="absolute inset-0 bg-black/55" />
          <div className="relative mx-auto flex min-h-[560px] max-w-4xl flex-col items-center justify-center px-5 py-24 text-center text-white">
            <span className="mb-6 h-px w-16 bg-[var(--a)]" />
            <h1 className={`text-4xl sm:text-6xl ${h}`}>{c.heroTitle}</h1>
            <p className="mt-5 max-w-xl text-lg text-white/80">{c.heroSubtitle}</p>
            <div className="mt-10 w-full text-left">{search}</div>
          </div>
        </section>
      ) : (
        <section className="relative">
          <Img src={hero} alt="" className="absolute inset-0 h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/25 to-transparent" />
          <div className="relative mx-auto flex min-h-[520px] max-w-6xl flex-col justify-end px-5 pt-32 pb-10 text-white">
            <h1 className={`max-w-3xl text-4xl sm:text-6xl ${h}`}>{c.heroTitle}</h1>
            <p className="mt-4 max-w-xl text-lg text-white/85">{c.heroSubtitle}</p>
            <div className="mt-8 max-w-5xl">{search}</div>
          </div>
        </section>
      )}

      {highlights.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 pt-10">
          <ul className="grid gap-x-8 gap-y-3 border-y border-[var(--line)] py-5 sm:grid-cols-3">
            {highlights.map((x) => (
              <li key={x} className="flex items-center gap-2 text-sm"><Check className="h-4 w-4 shrink-0 text-[var(--a)]" />{x}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-5 pt-14">
        <div className="mb-6 flex items-end justify-between gap-4">
          <h2 className={`text-3xl ${h}`}>{t.ourPlaces}</h2>
          {listings.length > 6 && (
            <Link href={`${base}/enheter`} className="flex items-center gap-1 text-sm font-medium text-[var(--p)]">{t.seeAll}<ArrowRight className="h-4 w-4" /></Link>
          )}
        </div>
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {listings.slice(0, 6).map((l) => (
            <UnitCard key={l.id} l={l} href={`${base}/enheter/${l.id}`} t={t} rounded={rounded} />
          ))}
        </div>
      </section>

      {c.showAbout && c.aboutText && (
        <section className="mx-auto mt-20 grid max-w-6xl items-center gap-10 px-5 md:grid-cols-2">
          <Img src={imageUrl(c.aboutImage || listings[1]?.images[0] || c.heroImage, 1200)} alt="" className={`aspect-[5/4] w-full ${rounded}`} />
          <div>
            <h2 className={`text-3xl ${h}`}>{c.aboutTitle}</h2>
            <p className="mt-4 line-clamp-[8] whitespace-pre-line leading-relaxed text-[var(--muted)]">{c.aboutText}</p>
            <Link href={`${base}/om-oss`} className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-[var(--p)]">{t.about}<ArrowRight className="h-4 w-4" /></Link>
          </div>
        </section>
      )}
    </main>
  );
}
