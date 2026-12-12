import { requireOrganizationIdForPage } from "@/lib/payments/auth";
import { cabinOverview } from "@/lib/cabin/service";
import { staffLinks } from "@/lib/staff/service";
import * as source from "@/lib/ops/source";
import { CabinView } from "./CabinView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hyttedrift" };

export default async function CabinPage() {
  const orgId = await requireOrganizationIdForPage();
  const [overview, links, properties] = await Promise.all([cabinOverview(orgId), staffLinks(orgId), source.listProperties(orgId)]);
  return <CabinView {...overview} staff={links} properties={properties.map((p) => ({ id: p.id, name: p.nickname || p.name }))} />;
}
