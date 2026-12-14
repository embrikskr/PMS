import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideView } from "@/components/guide/GuideView";
import { bt } from "@/lib/booking/i18n";
import { company } from "@/lib/company";
import { getGuestLang, isGuestLang } from "@/lib/guest-lang";
import { bookingForGuest, guestAccess } from "@/lib/guidebook/guest";
import { publicFacts } from "@/lib/guidebook/secure";
import { getGuideSource } from "@/lib/guidebook/service";
import { getGuestStay } from "@/lib/guidebook/stay";
import { applyTranslation, contentLanguage } from "@/lib/guidebook/translate";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ lang?: string; b?: string; g?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const src = await getGuideSource((await params).token);
  const guide = src?.guide;
  const lang = await getGuestLang((await searchParams).lang, guide && isGuestLang(guide.language) ? guide.language : undefined);
  const t = bt(lang);
  const shown = guide ? applyTranslation(guide, src.translations[contentLanguage(lang, guide.language, src.translations)], lang) : null;
  return {
    title: shown ? `${shown.title} · ${t.guideTitle}` : t.guideTitle,
    description: shown?.intro,
    robots: { index: false, follow: false },
    // Personlige nøkler skal ikke lekke videre via Referer når gjesten trykker på lenker i guiden.
    referrer: "no-referrer",
  };
}

/**
 * Offentlig gjesteguide. Lenken sendes til gjesten (variabelen {{property.guidebook_url}}).
 * Med ?b=<nøkkel> fra bookingbekreftelsen, eller ?g=<signert nøkkel> fra automasjonene, vises også
 * gjestens eget opphold, dørkode og Wi-Fi-passord (fra innsjekkdagen) og tilleggsbutikken.
 */
export default async function GuidePage({ params, searchParams }: Props) {
  const { token } = await params;
  const sp = await searchParams;
  const src = await getGuideSource(token);
  if (!src) notFound();
  const stay = await getGuestStay(token, sp.b);
  const ref = await bookingForGuest(src, { b: sp.b, g: sp.g });
  const access = ref ? await guestAccess(src, token, ref) : null;
  const original = src.guide.language;
  // Fast tekst følger gjestens språk: ?lang=, cookie, bookingens språk, nettleseren, så guidens språk.
  const lang = await getGuestLang(sp.lang, stay?.lang ?? (isGuestLang(original) ? original : undefined));
  const shownLang = contentLanguage(lang, original, src.translations);
  const translated = shownLang !== original;
  const guide = applyTranslation(src.guide, src.translations[shownLang], shownLang);

  const facts = publicFacts(src.guide.facts, false);
  if (access?.wifiPassword) facts.wifiPassword = access.wifiPassword;
  const wifiNote = facts.wifiName && !facts.wifiPassword && src.guide.facts.wifiVisibility !== "always" ? (access ? "checkin_day" : "personal") : null;

  const keys = sp.b || sp.g ? { ...(sp.b ? { b: sp.b } : {}), ...(sp.g ? { g: sp.g } : {}) } : null;
  const originalHref = `/guide/${token}?${new URLSearchParams({ ...(keys ?? {}), lang: original }).toString()}`;
  return (
    <main className="min-h-screen bg-sand-50" lang={lang}>
      <GuideView
        guide={{ ...guide, facts }}
        lang={lang}
        stay={stay}
        product={company.product}
        switcher
        access={access}
        wifiNote={wifiNote}
        chat={{ token, keys: ref ? keys : null }}
        translatedHref={translated && isGuestLang(original) ? originalHref : null}
      />
    </main>
  );
}
