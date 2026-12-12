import type { MetadataRoute } from "next";
import { features } from "@/lib/marketing/features";
import { posts, solutions } from "@/lib/marketing/content";
import { helpArticles } from "@/lib/marketing/help";

const base = "https://fjordly.no";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    "", "/funksjoner", "/ai", "/priser", "/integrasjoner", "/kunder", "/bytt", "/om-oss", "/kontakt", "/demo",
    "/blogg", "/hjelp", "/partnere", "/karriere", "/sikkerhet", "/personvern", "/vilkar", "/informasjonskapsler",
  ];
  return [
    ...pages.map((p) => ({ url: `${base}${p}` })),
    ...features.map((f) => ({ url: `${base}/funksjoner/${f.slug}` })),
    ...solutions.map((s) => ({ url: `${base}/losninger/${s.slug}` })),
    ...posts.map((p) => ({ url: `${base}/blogg/${p.slug}`, lastModified: p.date })),
    ...helpArticles.map((a) => ({ url: `${base}/hjelp/${a.slug}` })),
  ];
}
