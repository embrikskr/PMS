import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { defaultGuidebook } from "@/lib/guidebook/defaults";
import { getGuidebookService } from "@/lib/guidebook/service";
import { GuideEditor } from "./GuideEditor";

export const metadata: Metadata = { title: "Rediger gjesteguide" };

export default async function GuideEditPage({ params }: { params: Promise<{ propertyId: string }> }) {
  const { propertyId } = await params;
  const svc = await getGuidebookService();
  if (!svc) redirect("/logg-inn");
  const property = (await svc.properties()).find((p) => p.id === propertyId);
  if (!property) notFound();
  const existing = await svc.store.getByProperty(propertyId);
  const initial = existing ?? { ...defaultGuidebook(property, svc.host), id: undefined };
  const base = svc.shareUrl("").replace(/\/$/, "");
  return (
    <GuideEditor
      initial={{ ...initial, id: existing?.id }}
      shareToken={existing?.shareToken ?? null}
      viewCount={existing?.viewCount ?? 0}
      shareBase={base}
      propertyName={property.name}
      city={property.city ?? null}
      readOnly={!svc.canEdit}
      isNew={!existing}
    />
  );
}
