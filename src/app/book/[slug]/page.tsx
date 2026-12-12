import type { Metadata } from "next";
import Link from "next/link";
import { BookShell } from "@/components/booking/BookShell";
import { Img } from "@/components/booking/Img";
import { bt, fmtMoney } from "@/lib/booking/i18n";
import { loadBookingSite } from "./load";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { site } = await loadBookingSite((await params).slug, (await searchParams).lang);
  return { title: { absolute: site.name }, description: site.tagline };
}

/** Vertens bookingside: velg overnattingssted. */
export default async function BookingSitePage({ params, searchParams }: Props) {
  const { site, lang } = await loadBookingSite((await params).slug, (await searchParams).lang);
  const t = bt(lang);
  return (
    <BookShell site={site} lang={lang}>
      <main className="mx-auto max-w-6xl px-5 py-8">
        <h1 className="font-display text-2xl font-semibold sm:text-3xl">{t.chooseUnit}</h1>
        {site.listings.length === 0 ? (
          <p className="mt-6 text-sm text-muted">{t.noUnits}</p>
        ) : (
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {site.listings.map((l) => (
              <li key={l.id}>
                <Link href={`/book/${site.slug}/${l.id}?lang=${lang}`} className="block overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-sand-200 hover:ring-sand-300">
                  {l.images[0] && <Img src={l.images[0]} alt={l.name} className="h-48 w-full" />}
                  <div className="p-4">
                    <p className="font-semibold">{l.name}</p>
                    <p className="mt-0.5 text-sm text-muted">{[l.city, l.region].filter(Boolean).join(", ")}</p>
                    <p className="mt-2 text-sm text-muted">{[t.guests(l.maxGuests), t.bedrooms(l.bedrooms), t.beds(l.beds)].join(" · ")}</p>
                    <div className="mt-3 flex items-center justify-between">
                      {l.fromPrice > 0 ? (
                        <span className="text-sm">
                          {t.from} <span className="font-semibold">{fmtMoney(l.fromPrice, l.currency, lang)}</span> {t.perNight}
                        </span>
                      ) : (
                        <span />
                      )}
                      <span className="rounded-lg px-3 py-1.5 text-sm font-semibold text-white" style={{ background: site.accent }}>
                        {t.book}
                      </span>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </BookShell>
  );
}
