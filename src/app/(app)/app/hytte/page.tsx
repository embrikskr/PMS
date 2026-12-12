import { cabinOverview } from "@/lib/cabin/service";
import { requireOpsOrgForPage } from "@/lib/ops/auth";
import * as source from "@/lib/ops/source";
import { getLocale } from "@/i18n/server";
import { cabinText } from "@/i18n/messages/app/cabin";
import { CabinView } from "./CabinView";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return { title: cabinText[await getLocale()].title };
}

export default async function CabinPage() {
  const { orgId } = await requireOpsOrgForPage();
  const [overview, properties] = await Promise.all([cabinOverview(orgId), source.listProperties(orgId)]);
  return <CabinView {...overview} properties={properties.map((p) => ({ id: p.id, name: p.nickname || p.name }))} />;
}
