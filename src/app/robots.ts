import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/marketing/seo";

/** Nettsiden (alle språk) er åpen. Dashbordet, API-et og gjeste-, renholds- og eiersider skal ikke indekseres. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/app", "/api", "/admin", "/betal", "/renhold", "/eier", "/guide"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
