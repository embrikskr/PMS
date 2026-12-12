import { listPricingEventsAction } from "./actions";
import { PricingView } from "./PricingView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Smart prising" };

export default async function PricingPage() {
  // Vertens egne arrangementer. Feiler lesingen (f.eks. migrasjon ikke kjørt), vises siden uten.
  const events = await listPricingEventsAction();
  return <PricingView initialEvents={events.ok ? events.data : []} eventsError={events.ok ? null : events.error} />;
}
