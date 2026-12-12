import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen, Eye, ExternalLink, Pencil } from "lucide-react";
import { Badge, Card, PageHeader } from "@/components/app/ui";
import { getGuidebookService } from "@/lib/guidebook/service";

export const metadata: Metadata = { title: "Gjesteguide" };

export default async function GuidebookListPage() {
  const svc = await getGuidebookService();
  if (!svc) redirect("/logg-inn");
  const [properties, guides] = await Promise.all([svc.properties(), svc.store.list()]);
  const byProperty = new Map(guides.map((g) => [g.propertyId, g]));
  const published = guides.filter((g) => g.published).length;
  return (
    <div>
      <PageHeader
        title="Gjesteguide"
        subtitle="En digital velkomstperm per eiendom: innsjekk, Wi-Fi, husregler og lokale tips. Lenken sendes automatisk før ankomst."
      />
      <Card className="mb-6 flex flex-wrap items-center gap-4 p-5">
        <span className="flex h-10 w-10 items-center justify-center rounded-md bg-fjord-50 text-fjord-600">
          <BookOpen className="h-5 w-5" />
        </span>
        <div className="min-w-[200px] flex-1 text-sm">
          <p className="font-semibold">
            {published} av {properties.length} eiendommer har publisert guide
          </p>
          <p className="text-muted">
            Bruk variabelen <code className="rounded bg-sand-100 px-1 text-xs">{"{{property.guidebook_url}}"}</code> i meldinger. Automasjonen «Innsjekkinfo og gjesteguide» sender den tre dager før innsjekk.
          </p>
        </div>
        <Link href="/app/automatisering" className="text-sm font-medium text-fjord-600 hover:underline">
          Se automasjoner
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
                  {g?.published ? <Badge tone="green">Publisert</Badge> : g ? <Badge tone="amber">Utkast</Badge> : <Badge>Ikke laget</Badge>}
                </div>
              </div>
              <div className="p-4">
                <p className="font-semibold">{p.name}</p>
                <p className="text-xs text-muted">
                  {g ? `${g.sections.filter((s) => !s.hidden).length} seksjoner · ${g.viewCount} visninger` : "Vi fyller ut et forslag fra eiendommen"}
                </p>
                <div className="mt-3 flex items-center gap-3 text-sm">
                  <Link href={`/app/guidebok/${p.id}`} className="inline-flex items-center gap-1 font-medium text-fjord-700 hover:underline">
                    <Pencil className="h-3.5 w-3.5" />
                    {g ? "Rediger" : "Lag guide"}
                  </Link>
                  {g?.published && (
                    <a href={`/guide/${g.shareToken}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-muted hover:text-ink">
                      <Eye className="h-3.5 w-3.5" />
                      Åpne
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
