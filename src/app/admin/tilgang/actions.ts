"use server";

import { redirect } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/billing/admin";
import { company } from "@/lib/company";
import { emailLayout, escapeHtml, internalInbox, sendEmail } from "@/lib/email";
import { ACCESS_LINK_DAYS, createAccessToken } from "@/lib/signup-access";
import { siteUrl } from "@/lib/supabase/env";

/** Sender den personlige registreringslenken til kunden på e-post. */
export async function sendAccessLink(formData: FormData) {
  await requirePlatformAdmin();
  const email = String(formData.get("epost") ?? "").trim().toLowerCase();
  const token = createAccessToken(email);
  const back = (status: string) => redirect(`/admin/tilgang?epost=${encodeURIComponent(email)}&sendt=${status}`);
  if (!token) return back("feil");
  const link = `${siteUrl()}/registrer?tilgang=${token}`;
  const text = `Hei!\n\nVelkommen til ${company.product}. Du kan nå opprette kontoen din her:\n\n${link}\n\nLenken gjelder for ${email} i ${ACCESS_LINK_DAYS} dager. Svar på denne e-posten hvis du lurer på noe.\n\nHilsen ${company.product}`;
  const res = await sendEmail({
    to: email,
    replyTo: internalInbox() ?? undefined,
    subject: `Opprett kontoen din hos ${company.product}`,
    text,
    html: emailLayout(
      `<p style="margin:0 0 12px">Hei!</p><p style="margin:0 0 12px">Velkommen til ${escapeHtml(company.product)}. Du kan nå opprette kontoen din:</p><p style="margin:0 0 12px"><a href="${escapeHtml(link)}">Opprett konto</a></p><p style="margin:0 0 12px">Lenken gjelder for ${escapeHtml(email)} i ${ACCESS_LINK_DAYS} dager. Svar på denne e-posten hvis du lurer på noe.</p>`,
      { footer: company.product },
    ),
    tag: "signup-access",
  });
  return back(res.ok && !res.demo ? "ja" : "nei");
}
