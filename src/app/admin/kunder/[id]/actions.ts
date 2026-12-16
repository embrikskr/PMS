"use server";

import { redirect } from "next/navigation";
import { getCustomer } from "@/lib/admin/customers";
import { requirePlatformAdmin } from "@/lib/billing/admin";
import { company } from "@/lib/company";
import { emailLayout, escapeHtml, internalInbox, sendEmail } from "@/lib/email";

/** Send en e-post fra admin til en av kundens brukere. Svar går til din egen innboks. */
export async function emailCustomer(formData: FormData) {
  await requirePlatformAdmin();
  const id = String(formData.get("id") ?? "");
  const to = String(formData.get("to") ?? "").trim().toLowerCase();
  const subject = String(formData.get("subject") ?? "").trim().slice(0, 200);
  const body = String(formData.get("body") ?? "").trim().slice(0, 10_000);
  const back = (status: string) => redirect(`/admin/kunder/${encodeURIComponent(id)}?epost=${status}#epost`);
  const customer = await getCustomer(id);
  // Bare til en bruker som faktisk hører til kunden.
  if (!customer || !customer.members.some((m) => m.email?.toLowerCase() === to) || !subject || !body) return back("feil");
  const html = body
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const res = await sendEmail({
    to,
    replyTo: internalInbox() ?? undefined,
    subject,
    text: body,
    html: emailLayout(html, { footer: company.product }),
    tag: "admin-customer",
  });
  return back(res.ok && !res.demo ? "sendt" : res.ok ? "demo" : "feil");
}
