import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { legalDocs, legalTitles } from "@/lib/legal/docs";
import { pageMetadata } from "@/lib/marketing/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  return pageMetadata({ path: "/databehandleravtale", locale, title: legalTitles[locale].databehandleravtale });
}

export default async function Page() {
  const { locale } = await getI18n();
  const Doc = legalDocs[locale].databehandleravtale;
  return <Doc />;
}
