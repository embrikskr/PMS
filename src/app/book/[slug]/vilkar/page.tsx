import type { Metadata } from "next";
import Link from "next/link";
import { BookShell } from "@/components/booking/BookShell";
import { bt } from "@/lib/booking/i18n";
import { hostTerms } from "@/lib/booking/terms";
import { describePolicy } from "@/lib/payments/policies";
import { getCancellationPolicy } from "@/lib/payments/policy-store";
import { loadBookingSite } from "../load";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: true } };

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string }> };

/** Vertens vilkår for booking, som gjesten godtar før betaling. */
export default async function TermsPage({ params, searchParams }: Props) {
  const { site, lang } = await loadBookingSite((await params).slug, (await searchParams).lang);
  const t = bt(lang);
  const policy = await getCancellationPolicy(site.organizationId, null);
  const doc = hostTerms(site, lang, describePolicy(policy, lang));
  return (
    <BookShell site={site} lang={lang}>
      <main className="mx-auto max-w-2xl px-5 py-10">
        <Link href={`/book/${site.slug}?lang=${lang}`} className="text-sm text-muted hover:text-ink">
          ← {t.termsBack}
        </Link>
        <h1 className="mt-4 font-display text-2xl font-semibold sm:text-3xl">{doc.title}</h1>
        <p className="mt-1 text-sm text-muted">{site.name}</p>
        <div className="mt-6 space-y-6 text-[15px] leading-relaxed">
          {doc.sections.map((s, i) => (
            <section key={i}>
              {s.heading && <h2 className="font-display text-lg font-semibold">{doc.custom ? s.heading : `${i + 1}. ${s.heading}`}</h2>}
              {s.paragraphs.slice(0, 1).map((p) => (
                <p key={p} className="mt-2 whitespace-pre-line">{p}</p>
              ))}
              {s.list && s.list.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {s.list.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              )}
              {s.paragraphs.slice(1).map((p) => (
                <p key={p} className="mt-2 whitespace-pre-line">{p}</p>
              ))}
            </section>
          ))}
        </div>
      </main>
    </BookShell>
  );
}
