import type { Metadata } from "next";
import { getLocale } from "@/i18n/server";
import { pricingText } from "@/i18n/messages/app/pricing";
import { listPricingEventsAction } from "./actions";
import { PricingView } from "./PricingView";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: pricingText[await getLocale()].title };
}

export default async function PricingPage() {
  // Vertens egne arrangementer. Feiler lesingen (f.eks. migrasjon ikke kjørt), vises siden uten.
  const events = await listPricingEventsAction();
  return <PricingView initialEvents={events.ok ? events.data : []} eventsError={events.ok ? null : events.error} />;
}
