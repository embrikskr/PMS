import { ct } from "@/lib/checkin/i18n";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookShell } from "@/components/booking/BookShell";
import { BookingWidget } from "@/components/booking/BookingWidget";
import { Img } from "@/components/booking/Img";
import { isIsoDate } from "@/lib/booking/dates";
import { bt } from "@/lib/booking/i18n";
import { checkoutTerms } from "@/lib/booking/service";
import { loadBookingSite } from "../load";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string; listingId: string }>;
  searchParams: Promise<{ lang?: string; inn?: string; ut?: string; gjester?: string }>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug, listingId } = await params;
  const { site } = await loadBookingSite(slug, (await searchParams).lang);
  const l = site.listings.find((x) => x.id === listingId);
  return l ? { title: { absolute: `${l.name} · ${site.name}` }, description: l.description.slice(0, 160) } : {};
}

/** Bookingsiden for én enhet: datoer, pris, vilkår og videre til betaling. På gjestens språk. */
export default async function ListingBookingPage({ params, searchParams }: Props) {
  const { slug, listingId } = await params;
  const sp = await searchParams;
  const { site, lang } = await loadBookingSite(slug, sp.lang);
  const l = site.listings.find((x) => x.id === listingId);
  if (!l) notFound();
  const t = bt(lang);
  const terms = await checkoutTerms(site, l, lang);

  return (
    <BookShell site={site} lang={lang}>
      <main className="mx-auto max-w-6xl px-5 py-8">
        <h1 className="font-display text-2xl font-semibold sm:text-4xl">{l.name}</h1>
        <p className="mt-1 text-sm text-muted">{[l.city, l.region].filter(Boolean).join(", ")}</p>
        <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_400px]">
          <div>
            {l.images[0] && <Img src={l.images[0]} alt={l.name} className="h-64 w-full rounded-3xl sm:h-96" />}
            <p className="mt-5 text-sm text-muted">{[t.guests(l.maxGuests), t.bedrooms(l.bedrooms), t.beds(l.beds), t.baths(l.bathrooms)].join(" · ")}</p>
            <p className="mt-1 text-sm text-muted">{t.checkInOut(l.checkInTime, l.checkOutTime)}</p>
            <p className="mt-5 whitespace-pre-line leading-relaxed">{l.description}</p>

            <h2 className="mt-8 font-display text-lg font-semibold">{t.cancellationTitle}</h2>
            <ul className="mt-2 space-y-1 text-sm text-ink/80">
              {terms.policy.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {terms.houseRules.length > 0 && (
              <>
                <h2 className="mt-8 font-display text-lg font-semibold">{t.houseRulesTitle}</h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink/80">
                  {terms.houseRules.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </>
            )}
            {terms.protection.length > 0 && (
              <ul className="mt-4 space-y-1 text-sm text-ink/80">
                {terms.protection.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}
            {terms.checkin.lines.length > 0 && (
              <>
                <h2 className="mt-8 font-display text-lg font-semibold">{ct(lang).beforeTitle}</h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink/80">
                  {terms.checkin.lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                {terms.checkin.contractUrl && (
                  <p className="mt-2 text-sm">
                    <a href={terms.checkin.contractUrl} className="font-medium underline">
                      {ct(lang).readContract}
                    </a>
                  </p>
                )}
              </>
            )}
            {l.registrationNumber && (
              <p className="mt-6 text-sm text-muted">
                {t.registrationNo}: {l.registrationNumber}
              </p>
            )}
            <p className="mt-6 text-sm">
              <a href={terms.termsUrl} className="font-medium underline">
                {t.termsTitle}
              </a>
            </p>
          </div>
          <BookingWidget
            slug={site.slug}
            lang={lang}
            listing={{ id: l.id, currency: l.currency, maxGuests: l.maxGuests, minNights: l.minNights }}
            accent={site.accent}
            defaults={{
              checkIn: isIsoDate(sp.inn) ? sp.inn : "",
              checkOut: isIsoDate(sp.ut) ? sp.ut : "",
              guests: Math.min(l.maxGuests, Math.max(1, Number(sp.gjester) || 2)),
            }}
          />
        </div>
      </main>
    </BookShell>
  );
}
