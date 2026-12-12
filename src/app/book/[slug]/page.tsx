import { redirect } from "next/navigation";

/** Gamle bookinglenker går til utleiers nettside (/s/[slug]). */
export default async function OldBookingPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string>> }) {
  const { slug } = await params;
  const qs = new URLSearchParams(await searchParams).toString();
  redirect(`/s/${encodeURIComponent(slug)}/enheter${qs ? `?${qs}` : ""}`);
}
