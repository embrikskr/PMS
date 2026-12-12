import { notFound } from "next/navigation";
import { loadSite } from "@/lib/site/load";
import { imageUrl } from "@/lib/site/config";
import { headingFont } from "@/components/site/theme";
import { Img } from "@/components/booking/Img";

export default async function AboutPage({ params }: { params: Promise<{ site: string }> }) {
  const s = await loadSite((await params).site);
  if (!s || !s.config.showAbout) notFound();
  const { config: c } = s;
  const img = imageUrl(c.aboutImage || s.listings[1]?.images[0] || c.heroImage, 1600);
  return (
    <main className="mx-auto max-w-4xl px-5 pt-12">
      <h1 className={`text-4xl sm:text-5xl ${headingFont(c)}`}>{c.aboutTitle}</h1>
      {img && <Img src={img} alt="" className={`mt-8 aspect-[16/8] w-full ${c.template === "fjord" ? "rounded-2xl" : c.template === "studio" ? "rounded-md" : ""}`} />}
      <p className="mt-8 whitespace-pre-line text-lg leading-relaxed">{c.aboutText || c.heroSubtitle}</p>
    </main>
  );
}
