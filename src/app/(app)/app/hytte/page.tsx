import { cabinOverview } from "@/lib/cabin/service";
import { requireOpsOrgForPage } from "@/lib/ops/auth";
import * as source from "@/lib/ops/source";
import { CabinView } from "./CabinView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hyttedrift" };

export default async function CabinPage() {
  const { orgId } = await requireOpsOrgForPage();
  const [overview, properties] = await Promise.all([cabinOverview(orgId), source.listProperties(orgId)]);
  return <CabinView {...overview} properties={properties.map((p) => ({ id: p.id, name: p.nickname || p.name }))} />;
}
