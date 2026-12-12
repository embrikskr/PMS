import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideView } from "@/components/guide/GuideView";
import { getPublicGuidebook } from "@/lib/guidebook/service";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = await getPublicGuidebook((await params).token);
  return {
    title: guide ? `${guide.title} · Gjesteguide` : "Gjesteguide",
    description: guide?.intro,
    robots: { index: false, follow: false },
  };
}

/** Offentlig gjesteguide. Lenken sendes til gjesten (variabelen {{property.guidebook_url}}). */
export default async function GuidePage({ params }: Props) {
  const guide = await getPublicGuidebook((await params).token);
  if (!guide) notFound();
  return (
    <main className="min-h-screen bg-sand-50">
      <GuideView guide={guide} />
    </main>
  );
}
