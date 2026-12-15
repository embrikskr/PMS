import type { Metadata } from "next";
import { Inter, Inter_Tight, Fraunces } from "next/font/google";
import "./globals.css";
import { htmlLang } from "@/i18n/config";
import { getI18n, getLocale } from "@/i18n/server";
import { company } from "@/lib/company";
import { getMarketingText } from "@/lib/marketing/i18n";
import { SITE_URL } from "@/lib/marketing/seo";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const interTight = Inter_Tight({ variable: "--font-tight", subsets: ["latin"], weight: ["500", "600", "700"] });
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["SOFT", "opsz"],
});

/** Standardtittel og -beskrivelse på språket i adressen. Sidene setter egne titler, canonical og hreflang. */
export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const m = getMarketingText(locale).meta;
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: m.siteTitle, template: `%s · ${company.product}` },
    description: t.home.lead,
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={htmlLang[await getLocale()]}>
      <body className={`${inter.variable} ${interTight.variable} ${fraunces.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}
