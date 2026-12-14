import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { defaultGuidebook } from "@/lib/guidebook/defaults";
import { getGuidebookService } from "@/lib/guidebook/service";
import { getLocale } from "@/i18n/server";
import { guidebookText } from "@/i18n/messages/app/guidebook";
import { GuideEditor } from "./GuideEditor";

export async function generateMetadata(): Promise<Metadata> {
  return { title: guidebookText[await getLocale()].titleEdit };
}

export default async function GuideEditPage({ params }: { params: Promise<{ propertyId: string }> }) {
  const { propertyId } = await params;
  const svc = await getGuidebookService();
  if (!svc) redirect("/logg-inn");
  const property = (await svc.properties()).find((p) => p.id === propertyId);
  if (!property) notFound();
  const existing = await svc.store.getByProperty(propertyId);
  // Forslaget til ny guide skrives på språket verten bruker i dashbordet.
  const initial = existing ?? { ...defaultGuidebook(property, svc.host, await getLocale()), id: undefined };
  const base = svc.shareUrl("").replace(/\/$/, "");
  return (
    <GuideEditor
      initial={{ ...withoutTranslations(initial), id: existing?.id }}
      shareToken={existing?.shareToken ?? null}
      viewCount={existing?.viewCount ?? 0}
      shareBase={base}
      propertyName={property.name}
      city={property.city ?? null}
      readOnly={!svc.canEdit}
      isNew={!existing}
      translations={existing?.translations ?? {}}
    />
  );
}

function withoutTranslations<T extends { translations?: unknown }>(g: T): Omit<T, "translations"> {
  const { translations: _t, ...rest } = g;
  void _t;
  return rest;
}
