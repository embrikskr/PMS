import { Header } from "@/components/marketing/Header";
import { Footer } from "@/components/marketing/Footer";
import { ScrollReveal } from "@/components/marketing/ScrollReveal";
import { SiteChat } from "@/components/marketing/SiteChat";
import { features } from "@/lib/features";
import { LanguageNotice } from "@/components/marketing/LanguageNotice";
import { I18nProvider } from "@/i18n/client";
import { getCookieLocale, getI18n } from "@/i18n/server";

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  // Språket kommer fra adressen (middleware): norsk uten prefiks, ellers /sv, /da, /fi, /en.
  const { locale, t } = await getI18n();
  const preferred = await getCookieLocale();
  return (
    <I18nProvider locale={locale}>
      <div className="site">
      <a href="#innhold" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
        {t.common.skipToContent}
      </a>
      <Header />
      <LanguageNotice preferred={preferred} />
      <main id="innhold">{children}</main>
      <Footer />
      {features.siteChat && <SiteChat />}
      <ScrollReveal />
      </div>
    </I18nProvider>
  );
}
