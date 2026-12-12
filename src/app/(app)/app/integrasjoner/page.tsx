import { IntegrationsView } from "./IntegrationsView";
import { integrationStatuses } from "./status";

export const dynamic = "force-dynamic";
export const metadata = { title: "Integrasjoner" };

export default async function IntegrationsPage() {
  return <IntegrationsView status={await integrationStatuses()} />;
}
