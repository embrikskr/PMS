import { requireOrganizationIdForPage } from "@/lib/payments/auth";
import { verificationOverview } from "@/lib/identity/service";
import { notFound } from "next/navigation";
import { features } from "@/lib/features";
import { IdView } from "./IdView";

export const dynamic = "force-dynamic";
export const metadata = { title: "ID-sjekk" };

export default async function IdPage() {
  if (!features.idCheck) notFound();
  const orgId = await requireOrganizationIdForPage();
  return <IdView {...await verificationOverview(orgId)} />;
}
