"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/billing/admin";
import { LEAD_STATUSES, updateLead, type LeadStatus } from "@/lib/leads/store";

/** Lagre status og notat på en henvendelse. Går tilbake til samme liste. */
export async function saveLead(formData: FormData) {
  await requirePlatformAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as LeadStatus;
  const note = formData.get("note");
  const back = String(formData.get("back") ?? "/admin/foresporsler");
  const safeBack = back.startsWith("/admin/foresporsler") ? back : "/admin/foresporsler";
  let error: string | null = null;
  try {
    await updateLead(id, {
      status: (LEAD_STATUSES as readonly string[]).includes(status) ? status : undefined,
      note: note === null ? undefined : String(note),
    });
  } catch (err) {
    error = err instanceof Error ? err.message : "Kunne ikke lagre";
  }
  revalidatePath("/admin", "layout");
  const url = new URL(safeBack, "http://x");
  if (error) url.searchParams.set("feil", error);
  else url.searchParams.set("lagret", id);
  redirect(url.pathname + url.search + `#${id}`);
}
