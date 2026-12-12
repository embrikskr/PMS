import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // Pilotprogrammet er fjernet (Embrik 2026-12-12). Gamle lenker går til demo.
    return [{ source: "/kunder", destination: "/demo", permanent: false }];
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
};

export default nextConfig;
