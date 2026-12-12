import { getLocale } from "@/i18n/server";
import { integrationsText } from "@/i18n/messages/app/integrations";
import { IntegrationsView } from "./IntegrationsView";
import { integrationStatuses } from "./status";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return { title: integrationsText[await getLocale()].title };
}

export default async function IntegrationsPage() {
  return <IntegrationsView status={await integrationStatuses()} />;
}
