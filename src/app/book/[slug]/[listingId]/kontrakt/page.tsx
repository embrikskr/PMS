import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookShell } from "@/components/booking/BookShell";
import { bt } from "@/lib/booking/i18n";
import { ct } from "@/lib/checkin/i18n";
import { getRequirements } from "@/lib/checkin/service";
import { loadBookingSite } from "../../load";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: true } };

type Props = { params: Promise<{ slug: string; listingId: string }>; searchParams: Promise<{ lang?: string }> };

/** Leiekontrakten for enheten, så gjesten kan lese den før booking. Den godtas etter booking på /innsjekk. */
export default async function ContractPage({ params, searchParams }: Props) {
  const { slug, listingId } = await params;
  const { site, lang } = await loadBookingSite(slug, (await searchParams).lang);
  const l = site.listings.find((x) => x.id === listingId);
  if (!l) notFound();
  const req = await getRequirements(site.organizationId, l.propertyId);
  if (!req.requireContract || !req.contract) notFound();
  const t = ct(lang);
  return (
    <BookShell site={site} lang={lang}>
      <main className="mx-auto max-w-2xl px-5 py-10">
        <Link href={`/book/${site.slug}/${l.id}?lang=${lang}`} className="text-sm text-muted hover:text-ink">
          ← {bt(lang).termsBack}
        </Link>
        <h1 className="mt-4 font-display text-2xl font-semibold sm:text-3xl">{t.contractPageTitle}</h1>
        <p className="mt-1 text-sm text-muted">
          {l.name} · {t.contractVersion(req.contract.version)}
        </p>
        <div className="mt-6 whitespace-pre-line text-[15px] leading-relaxed">{req.contract.text}</div>
      </main>
    </BookShell>
  );
}
