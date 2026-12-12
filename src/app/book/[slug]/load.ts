import "server-only";
import { notFound } from "next/navigation";
import { getBookingRepo } from "@/lib/booking";
import { sitePublished } from "@/lib/booking/service";
import { getGuestLang } from "@/lib/guest-lang";

/** Bookingsiden finnes bare for organisasjoner med publisert nettside. */
export async function loadBookingSite(slug: string, searchLang?: string) {
  const [lang, published] = await Promise.all([getGuestLang(searchLang), sitePublished(slug)]);
  const site = published ? await getBookingRepo().getSite(slug) : null;
  if (!site) notFound();
  return { site, lang };
}
