import type { Metadata } from "next";
import { Geist, Geist_Mono, Schibsted_Grotesk } from "next/font/google";
import { BRAND } from "@/lib/brand";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const schibsted = Schibsted_Grotesk({ variable: "--font-schibsted", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(`https://${BRAND.domain}`),
  title: {
    default: `${BRAND.name} – utleiesystem for hytter og leiligheter i Norden`,
    template: `%s · ${BRAND.name}`,
  },
  description: `${BRAND.name} samler bookinger fra Airbnb, Booking.com og Vrbo, svarer gjestene med AI og tar betalt med Vipps. Laget for nordiske utleiere.`,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="nb">
      <body className={`${geist.variable} ${geistMono.variable} ${schibsted.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}
