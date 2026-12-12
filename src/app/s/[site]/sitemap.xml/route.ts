import { loadSite } from "@/lib/site/load";
import { buildSitemapXml } from "@/lib/site/seo";

export const dynamic = "force-dynamic";

/** sitemap.xml med vertens egne sider (ikke plattformens). Upublisert eller forhåndsvisning: 404. */
export async function GET(_req: Request, { params }: { params: Promise<{ site: string }> }) {
  const s = await loadSite((await params).site);
  if (!s || !s.published || s.preview) return new Response("Not found", { status: 404, headers: { "x-robots-tag": "noindex" } });
  return new Response(buildSitemapXml(s), { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
