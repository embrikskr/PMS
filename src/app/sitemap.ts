import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { languageAlternates, norwegianOnlyPaths, translatedPaths } from "@/i18n/routing";
import { features } from "@/lib/marketing/features";
import { posts, solutions } from "@/lib/marketing/content";
import { helpArticles } from "@/lib/marketing/help";
import { absoluteUrl, SITE_URL } from "@/lib/marketing/seo";

/** Oversatte sider: én linje per språk (norsk uten prefiks, ellers /sv, /da, /fi, /en), med hreflang til de andre. */
function translated(path: string): MetadataRoute.Sitemap {
  const languages = languageAlternates(path, SITE_URL);
  return locales.map((l) => ({ url: absoluteUrl(path, l), alternates: { languages } }));
}

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...translatedPaths.flatMap((p) => translated(p)),
    ...features.flatMap((f) => translated(`/funksjoner/${f.slug}`)),
    ...solutions.flatMap((s) => translated(`/losninger/${s.slug}`)),
    // Juridiske sider, blogg og hjelpeartikler finnes bare på norsk.
    ...norwegianOnlyPaths.map((p) => ({ url: absoluteUrl(p) })),
    ...posts.map((p) => ({ url: absoluteUrl(`/blogg/${p.slug}`), lastModified: p.date })),
    ...helpArticles.map((a) => ({ url: absoluteUrl(`/hjelp/${a.slug}`) })),
  ];
}
