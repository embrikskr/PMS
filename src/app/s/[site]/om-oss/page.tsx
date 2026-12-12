import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadSite } from "@/lib/site/load";
import { imageUrl } from "@/lib/site/config";
import { siteMetadata } from "@/lib/site/seo";
import { headingFont } from "@/components/site/theme";
import { SiteImg } from "@/components/site/SiteImg";
import { SiteShell } from "@/components/site/SiteShell";

type Props = { params: Promise<{ site: string }>; searchParams: Promise<{ lang?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const s = await loadSite((await params).site, (await searchParams).lang);
  if (!s || !s.config.showAbout) return {};
  const c = s.config;
  return siteMetadata(s, { path: "/om-oss", title: `${c.aboutTitle || s.t.about} · ${c.name}`, description: c.aboutText || c.heroSubtitle, image: c.aboutImage || c.heroImage });
}

export default async function AboutPage({ params, searchParams }: Props) {
  const s = await loadSite((await params).site, (await searchParams).lang);
  if (!s || !s.config.showAbout) notFound();
  const { config: c } = s;
  const img = imageUrl(c.aboutImage || s.listings[1]?.images[0] || c.heroImage, 1600);
  return (
    <SiteShell s={s}>
      <main className="mx-auto max-w-4xl px-5 pt-12">
        <h1 className={`text-4xl sm:text-5xl ${headingFont(c)}`}>{c.aboutTitle || s.t.about}</h1>
        {img && <SiteImg src={img} alt="" width={1600} sizes="(min-width: 900px) 860px, 100vw" priority className={`mt-8 aspect-[16/8] w-full ${c.template === "fjord" ? "rounded-2xl" : c.template === "studio" ? "rounded-md" : ""}`} />}
        <p className="mt-8 whitespace-pre-line text-lg leading-relaxed">{c.aboutText || c.heroSubtitle}</p>
      </main>
    </SiteShell>
  );
}
