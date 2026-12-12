import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen, Eye, ExternalLink, Pencil } from "lucide-react";
import { Badge, Card, PageHeader } from "@/components/app/ui";
import { getGuidebookService } from "@/lib/guidebook/service";
import { getLocale } from "@/i18n/server";
import { guidebookText } from "@/i18n/messages/app/guidebook";
import { presetText } from "@/i18n/messages/app/automations-presets";

export async function generateMetadata(): Promise<Metadata> {
  return { title: guidebookText[await getLocale()].title };
}

export default async function GuidebookListPage() {
  const svc = await getGuidebookService();
  if (!svc) redirect("/logg-inn");
  const [properties, guides] = await Promise.all([svc.properties(), svc.store.list()]);
  const byProperty = new Map(guides.map((g) => [g.propertyId, g]));
  const published = guides.filter((g) => g.published).length;
  const locale = await getLocale();
  const t = guidebookText[locale];
  return (
    <div>
      <PageHeader title={t.title} translated />
      <Card className="mb-6 flex flex-wrap items-center gap-4 p-5">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-fjord-50 text-fjord-600">
          <BookOpen className="h-5 w-5" />
        </span>
        <div className="min-w-[200px] flex-1 text-sm">
          <p className="font-semibold">
            {t.publishedOf(published, properties.length)}
          </p>
          <p className="text-muted">
            {t.hintBefore} <code className="rounded bg-sand-100 px-1 text-xs">{"{{property.guidebook_url}}"}</code> {t.hintAfter(presetText[locale].check_in_info.name)}
          </p>
        </div>
        <Link href="/app/automatisering" className="text-sm font-medium text-fjord-600 hover:underline">
          {t.seeAutomations}
        </Link>
      </Card>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {properties.map((p) => {
          const g = byProperty.get(p.id);
          return (
            <Card key={p.id} className="overflow-hidden">
              <div className="relative h-32 bg-fjord-800">
                {(g?.coverImageUrl || p.image) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={(g?.coverImageUrl || p.image)!} alt="" className="h-full w-full object-cover opacity-90" />
                )}
                <div className="absolute left-3 top-3">
                  {g?.published ? <Badge tone="green">{t.published}</Badge> : g ? <Badge tone="amber">{t.draft}</Badge> : <Badge>{t.notMade}</Badge>}
                </div>
              </div>
              <div className="p-4">
                <p className="font-semibold">{p.name}</p>
                <p className="text-xs text-muted">
                  {g ? t.sectionsViews(g.sections.filter((s) => !s.hidden).length, g.viewCount) : t.willSuggest}
                </p>
                <div className="mt-3 flex items-center gap-3 text-sm">
                  <Link href={`/app/guidebok/${p.id}`} className="inline-flex items-center gap-1 font-medium text-fjord-700 hover:underline">
                    <Pencil className="h-3.5 w-3.5" />
                    {g ? t.edit : t.make}
                  </Link>
                  {g?.published && (
                    <a href={`/guide/${g.shareToken}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-muted hover:text-ink">
                      <Eye className="h-3.5 w-3.5" />
                      {t.open}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
