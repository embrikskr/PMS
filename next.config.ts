import type { NextConfig } from "next";

// Standard sikkerhetshoder på alle svar. Ingen Content-Security-Policy for skript/stiler ennå
// (den må tilpasses Stripe, Supabase og bilder, og kan knekke sidene hvis den settes blindt).
// Sidene vises bare i ramme fra samme opphav (forhåndsvisningen i nettsidebyggeren bruker /s/<slug>).
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), browsing-topics=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    // Pilotprogrammet er fjernet (Embrik 2026-12-12). Gamle lenker går til demo.
    return [{ source: "/kunder", destination: "/demo", permanent: false }];
  },
  images: {
    // Bildene hentes rett fra kilden i riktig størrelse, se src/lib/image-loader.ts.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
};

export default nextConfig;
