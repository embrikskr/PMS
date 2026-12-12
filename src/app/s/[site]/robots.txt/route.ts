import { loadSite } from "@/lib/site/load";
import { buildRobotsTxt } from "@/lib/site/seo";

export const dynamic = "force-dynamic";

/** robots.txt for vertens nettside (underdomene eller eget domene). Upublisert: 404. */
export async function GET(_req: Request, { params }: { params: Promise<{ site: string }> }) {
  const s = await loadSite((await params).site);
  if (!s || !s.published) return new Response("User-agent: *\nDisallow: /\n", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "x-robots-tag": "noindex" } });
  return new Response(buildRobotsTxt(s), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
