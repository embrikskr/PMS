import { redirect } from "next/navigation";

/** Gamle lenker til en enhet går til enhetssiden på utleiers nettside. */
export default async function OldListingPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; listingId: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const { slug, listingId } = await params;
  const qs = new URLSearchParams(await searchParams).toString();
  redirect(`/s/${encodeURIComponent(slug)}/enheter/${encodeURIComponent(listingId)}${qs ? `?${qs}` : ""}`);
}
