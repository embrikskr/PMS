import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideView } from "@/components/guide/GuideView";
import { bt } from "@/lib/booking/i18n";
import { company } from "@/lib/company";
import { getGuestLang, isGuestLang } from "@/lib/guest-lang";
import { getPublicGuidebook } from "@/lib/guidebook/service";
import { getGuestStay } from "@/lib/guidebook/stay";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ lang?: string; b?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const guide = await getPublicGuidebook((await params).token);
  const lang = await getGuestLang((await searchParams).lang, guide && isGuestLang(guide.language) ? guide.language : undefined);
  const t = bt(lang);
  return {
    title: guide ? `${guide.title} · ${t.guideTitle}` : t.guideTitle,
    description: guide?.intro,
    robots: { index: false, follow: false },
  };
}

/**
 * Offentlig gjesteguide. Lenken sendes til gjesten (variabelen {{property.guidebook_url}}).
 * Med ?b=<nøkkel> fra bookingbekreftelsen vises også gjestens eget opphold.
 */
export default async function GuidePage({ params, searchParams }: Props) {
  const { token } = await params;
  const sp = await searchParams;
  const guide = await getPublicGuidebook(token);
  if (!guide) notFound();
  const stay = await getGuestStay(token, sp.b);
  // Fast tekst følger gjestens språk: ?lang=, cookie, bookingens språk, nettleseren, så guidens språk.
  const lang = await getGuestLang(sp.lang, stay?.lang ?? (isGuestLang(guide.language) ? guide.language : undefined));
  return (
    <main className="min-h-screen bg-sand-50" lang={lang}>
      <GuideView guide={guide} lang={lang} stay={stay} product={company.product} switcher />
    </main>
  );
}
