"use server";
import { headers } from "next/headers";
import { emailLayout, escapeHtml, sendEmail } from "@/lib/email";
import { isGuestLang } from "@/lib/guest-lang";
import { reportError } from "@/lib/observability";
import { RateLimiter, checkContactInput, contactEmailText, type ContactInput } from "@/lib/site/contact";
import { siteText } from "@/lib/site/i18n";
import { loadSite } from "@/lib/site/load";

type Result = { ok: true } | { ok: false; error: string };

const g = globalThis as unknown as { __siteContactLimits?: { perVisitor: RateLimiter; perSite: RateLimiter } };
const limits = (g.__siteContactLimits ??= {
  perVisitor: new RateLimiter(3, 10 * 60_000),
  perSite: new RateLimiter(40, 60 * 60_000),
});

/** Sender meldingen fra kontaktskjemaet til vertens kontaktadresse. Gjesten settes som svaradresse. */
export async function sendContactMessage(siteParam: string, lang: string, input: ContactInput): Promise<Result> {
  const t = siteText[isGuestLang(lang) ? lang : "nb"];
  try {
    const s = await loadSite(siteParam);
    if (!s || !s.config.showContact) return { ok: false, error: t.formFailed };
    const to = s.config.email || s.site.email || "";
    const failed = to && s.config.email ? t.formFailedDirect(s.config.email) : t.formFailed;

    const checked = checkContactInput(input);
    // Roboter får «sendt» uten at noe sendes, så de ikke prøver igjen.
    if (!checked.ok) return checked.reason === "bot" ? { ok: true } : { ok: false, error: t.formInvalid };
    if (!to) return { ok: false, error: t.formFailed };

    const h = await headers();
    const ip = (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "ukjent").trim();
    if (!limits.perVisitor.allow(`${s.site.slug}|${ip}`) || !limits.perSite.allow(s.site.slug)) return { ok: false, error: t.formRateLimited };

    const v = checked.value;
    const text = contactEmailText({ siteName: s.config.name, ...v });
    const html = emailLayout(
      `<p>Ny melding fra kontaktskjemaet på nettsiden.</p>
<p><strong>Navn:</strong> ${escapeHtml(v.name)}<br><strong>E-post:</strong> ${escapeHtml(v.email)}${v.phone ? `<br><strong>Telefon:</strong> ${escapeHtml(v.phone)}` : ""}</p>
<p style="white-space:pre-wrap">${escapeHtml(v.message)}</p>`,
      { title: `Melding fra ${v.name}`, footer: "Svar på denne e-posten for å svare gjesten direkte." },
    );
    const sent = await sendEmail({
      to,
      subject: `Melding fra ${v.name} via nettsiden`,
      text,
      html,
      replyTo: v.email,
      fromName: s.config.name,
      tag: "site-contact",
    });
    if (!sent.ok) {
      await reportError(new Error(sent.error || "Kontaktskjema: e-post ble ikke sendt"), { area: "site" });
      return { ok: false, error: failed };
    }
    return { ok: true };
  } catch (err) {
    await reportError(err, { area: "site" });
    return { ok: false, error: t.formFailed };
  }
}
