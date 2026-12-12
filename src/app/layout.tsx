import type { Metadata } from "next";
import { Inter, Fraunces } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["SOFT", "opsz"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://fjordly.no"),
  title: {
    default: "Fjordly – utleiesystem for hytter og leiligheter i Norden",
    template: "%s · Fjordly",
  },
  description:
    "Fjordly samler bookinger fra Airbnb, Booking.com og Vrbo, automatiserer gjestekommunikasjon med AI og tar betalt med Vipps. Laget for nordiske utleiere.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="nb">
      <body className={`${inter.variable} ${fraunces.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}
