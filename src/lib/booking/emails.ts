/**
 * Utgående e-post for direktebooking: bekreftelse til gjesten (på gjestens språk),
 * varsel til verten om ny booking, og varsel når en sen betaling må refunderes.
 * Hver e-post sendes bare én gang per booking (flagg på holdet), også ved gjentatte webhooks.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { company } from "@/lib/company";
import { emailLayout, escapeHtml, sendEmail } from "@/lib/email";
import { guideUrl, publishedGuideToken } from "@/lib/guidebook/public";
import { reportError } from "@/lib/observability";
import { CANCELLATION_POLICIES, describePolicy, isPolicyId } from "@/lib/payments/policies";
import { getCancellationPolicy } from "@/lib/payments/policy-store";
import { siteUrl } from "@/lib/supabase/env";
import { nightsBetween } from "./dates";
import { getHoldStore, holdsAreLive, type HoldMailFlag, type HoldRecord } from "./hold-store";
import { bt, fmtDate, fmtMoney } from "./i18n";
import { getBookingRepo } from "./index";
import type { BookingSite, Listing } from "./types";

/** Hvor varsler til verten skal: e-posten på bookingsiden, ellers eierens innloggings-e-post. */
export async function hostEmail(site: Pick<BookingSite, "email" | "organizationId">): Promise<string | null> {
  if (site.email) return site.email;
  if (!holdsAreLive()) return null;
  try {
    const { createAdminClient } = await import("@/lib/supabase/server");
    const db = createAdminClient() as unknown as SupabaseClient;
    const { data: member } = await db.from("organization_members").select("user_id").eq("organization_id", site.organizationId).eq("role", "owner").limit(1).maybeSingle();
    if (!member) return null;
    const { data: profile } = await db.from("profiles").select("email").eq("id", member.user_id).maybeSingle();
    return (profile?.email as string | null) ?? null;
  } catch {
    return null;
  }
}

/** Vertens kontakt-e-post for en organisasjon (svar-til på automatiske e-poster). */
export async function orgContactEmail(organizationId: string): Promise<string | null> {
  const pick = (settings: Record<string, unknown> | null | undefined) => {
    const web = (settings?.website as { published?: { email?: unknown } | null } | undefined)?.published;
    const v = [settings?.booking_email, web?.email].find((x) => typeof x === "string" && x.trim());
    return typeof v === "string" ? v.trim() : null;
  };
  try {
    if (!holdsAreLive()) {
      const { getPublicRepo } = await import("@/lib/data");
      return pick((await getPublicRepo().getOrg("nordichosts"))?.settings);
    }
    const { createAdminClient } = await import("@/lib/supabase/server");
    const db = createAdminClient() as unknown as SupabaseClient;
    const { data } = await db.from("organizations").select("settings").eq("id", organizationId).maybeSingle();
    return pick(data?.settings as Record<string, unknown> | null) ?? (await hostEmail({ email: null, organizationId }));
  } catch {
    return null;
  }
}

async function policyLines(h: HoldRecord) {
  const policy = isPolicyId(h.policyId) ? CANCELLATION_POLICIES[h.policyId] : await getCancellationPolicy(h.organizationId, h.listingId);
  return describePolicy(policy, h.lang);
}

interface Ctx {
  site: BookingSite;
  listing: Listing;
}

async function context(h: HoldRecord): Promise<Ctx | null> {
  return getBookingRepo().getListing(h.siteSlug, h.listingId);
}

/** Bygger bekreftelsen. Eksportert for tester. */
export async function buildConfirmation(h: HoldRecord, ctx: Ctx) {
  const t = bt(h.lang);
  const { site, listing } = ctx;
  const nights = nightsBetween(h.checkIn, h.checkOut);
  const money = (n: number) => fmtMoney(n, h.currency, h.lang, { decimals: n % 100 !== 0 });
  const token = await publishedGuideToken(listing.propertyId);
  const guide = token ? guideUrl(token, h.portalToken) : null;
  const policy = await policyLines(h);
  const place = [listing.address, [listing.city, listing.region].filter(Boolean).join(", ")].filter(Boolean).join(", ");
  const lines = (h.quote?.lines ?? []).map((l) => [l.description, money(l.gross)] as const);

  const rows: [string, string][] = [
    [t.mailCode, h.bookingCode],
    [t.mailCheckIn, `${fmtDate(h.checkIn, h.lang)}, ${t.mailTimeFrom(listing.checkInTime)}`],
    [t.mailCheckOut, `${fmtDate(h.checkOut, h.lang)}, ${t.mailTimeBy(listing.checkOutTime)}`],
    [t.mailAddress, place],
    [t.mailGuests, `${t.guests(h.guests)} · ${t.nights(nights)}`],
  ];
  const contact = [site.name, site.email, site.phone].filter(Boolean) as string[];

  const text = [
    t.mailHi(h.guest.name.split(" ")[0]),
    "",
    t.mailIntro(listing.name),
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    `${t.priceTitle}:`,
    ...lines.map(([d, a]) => `  ${d}: ${a}`),
    `  ${t.total}: ${money(h.total)}`,
    `  ${t.mailPaid}: ${money(h.paid)}`,
    "",
    `${t.cancellationTitle}:`,
    ...policy.map((l) => `  ${l}`),
    ...(guide ? ["", `${t.mailGuide}: ${guide}`] : []),
    "",
    `${t.mailContact}: ${contact.join(" · ")}`,
    "",
    t.mailRegards,
    site.name,
  ].join("\n");

  const e = escapeHtml;
  const td = 'style="padding:4px 12px 4px 0;vertical-align:top"';
  const html = emailLayout(
    [
      `<p>${e(t.mailHi(h.guest.name.split(" ")[0]))}</p><p>${e(t.mailIntro(listing.name))}</p>`,
      `<table style="border-collapse:collapse;font-size:15px">${rows.map(([k, v]) => `<tr><td ${td}><strong>${e(k)}</strong></td><td ${td}>${e(v)}</td></tr>`).join("")}</table>`,
      `<h2 style="font-size:16px;margin:20px 0 6px">${e(t.priceTitle)}</h2>`,
      `<table style="border-collapse:collapse;font-size:15px;width:100%">${lines.map(([d, a]) => `<tr><td ${td}>${e(d)}</td><td style="text-align:right">${e(a)}</td></tr>`).join("")}`,
      `<tr><td ${td}><strong>${e(t.total)}</strong></td><td style="text-align:right"><strong>${e(money(h.total))}</strong></td></tr>`,
      `<tr><td ${td}>${e(t.mailPaid)}</td><td style="text-align:right">${e(money(h.paid))}</td></tr></table>`,
      `<h2 style="font-size:16px;margin:20px 0 6px">${e(t.cancellationTitle)}</h2><ul style="margin:0;padding-left:18px">${policy.map((l) => `<li>${e(l)}</li>`).join("")}</ul>`,
      guide ? `<p style="margin-top:20px"><a href="${e(guide)}" style="color:#255fac;font-weight:600">${e(t.mailGuide)}</a></p>` : "",
      `<p style="margin-top:20px">${e(t.mailContact)}: ${contact.map(e).join(" · ")}</p><p>${e(t.mailRegards)}<br>${e(site.name)}</p>`,
    ].join(""),
    { title: t.mailSubject(listing.name), footer: t.poweredBy(company.product) },
  );
  return { subject: t.mailSubject(listing.name), text, html, guide };
}

/** Kjører `send` bare første gang for dette flagget. Feiler sendingen, slippes flagget så neste forsøk kan sende. */
async function once(h: HoldRecord, flag: HoldMailFlag, tag: string, send: () => Promise<{ ok: boolean; error?: string } | null>): Promise<boolean> {
  const store = getHoldStore();
  if (!(await store.claim(h.bookingId, flag))) return false;
  try {
    const res = await send();
    if (res && !res.ok) throw new Error(res.error ?? "Sending feilet");
    return true;
  } catch (err) {
    await store.unclaim(h.bookingId, flag);
    await reportError(err, { area: "booking", step: tag, bookingId: h.bookingId });
    return false;
  }
}

/** Bekreftelse til gjesten og «Ny direktebooking» til verten. Idempotent, kaster aldri. */
export async function sendConfirmationEmails(h: HoldRecord): Promise<void> {
  try {
    const ctx = await context(h);
    if (!ctx) throw new Error("Fant ikke eiendommen for bekreftelsen");
    const { site, listing } = ctx;
    const replyTo = (await hostEmail(site)) ?? undefined;

    await once(h, "confirmationSentAt", "booking-confirmation", async () => {
      const mail = await buildConfirmation(h, ctx);
      return sendEmail({ to: h.guest.email, subject: mail.subject, text: mail.text, html: mail.html, replyTo, fromName: site.name, tag: "booking-confirmation" });
    });

    await once(h, "hostNotifiedAt", "booking-host-notice", async () => {
      if (!replyTo) return null; // ingen adresse å varsle: bookingen vises uansett i dashbordet
      const nights = nightsBetween(h.checkIn, h.checkOut);
      const text = [
        `Ny direktebooking på ${listing.name}.`,
        "",
        `Gjest: ${h.guest.name}`,
        `E-post: ${h.guest.email}`,
        ...(h.guest.phone ? [`Telefon: ${h.guest.phone}`] : []),
        `Innsjekk: ${fmtDate(h.checkIn, "nb")}`,
        `Utsjekk: ${fmtDate(h.checkOut, "nb")} (${nights} ${nights === 1 ? "natt" : "netter"})`,
        `Gjester: ${h.guests}`,
        `Totalt: ${fmtMoney(h.total, h.currency, "nb")}`,
        `Betalt: ${fmtMoney(h.paid, h.currency, "nb")}`,
        `Bookingkode: ${h.bookingCode}`,
        "",
        `Se bookingen: ${siteUrl()}/app/bookinger`,
      ].join("\n");
      return sendEmail({
        to: replyTo,
        subject: `Ny direktebooking: ${listing.name}, ${fmtDate(h.checkIn, "nb", { day: "numeric", month: "short" })}–${fmtDate(h.checkOut, "nb", { day: "numeric", month: "short" })}`,
        text,
        html: emailLayout(escapeHtml(text).replace(/\n/g, "<br>"), { title: "Ny direktebooking" }),
        replyTo: h.guest.email,
        fromName: company.product,
        tag: "booking-host-notice",
      });
    });
  } catch (err) {
    await reportError(err, { area: "booking", step: "confirmation-emails", bookingId: h.bookingId });
  }
}

/** Betalingen kom etter at reservasjonen utløp og datoene er tatt: verten må refundere. */
export async function alertRefundNeeded(h: HoldRecord, paymentId: string): Promise<void> {
  try {
    await once(h, "refundAlertAt", "booking-refund-needed", async () => {
      await reportError(new Error("Betaling mottatt etter utløpt reservasjon, og datoene er ikke lenger ledige. Må refunderes."), {
        area: "booking",
        bookingId: h.bookingId,
        paymentId,
      });
      const ctx = await context(h);
      const to = ctx ? await hostEmail(ctx.site) : null;
      if (!to) return null;
      const text = [
        `En gjest betalte for ${ctx!.listing.name} etter at reservasjonen var utløpt, og datoene er i mellomtiden booket av noen andre.`,
        "",
        "Bookingen er IKKE bekreftet. Beløpet må refunderes til gjesten.",
        "",
        `Gjest: ${h.guest.name} (${h.guest.email})`,
        `Datoer: ${fmtDate(h.checkIn, "nb")} til ${fmtDate(h.checkOut, "nb")}`,
        `Betalt: ${fmtMoney(h.paid, h.currency, "nb")}`,
        `Bookingkode: ${h.bookingCode}`,
        "",
        `Refunder under Betalinger: ${siteUrl()}/app/betalinger`,
      ].join("\n");
      return sendEmail({
        to,
        subject: `Må refunderes: betaling etter utløpt reservasjon (${h.bookingCode})`,
        text,
        html: emailLayout(escapeHtml(text).replace(/\n/g, "<br>"), { title: "Betaling må refunderes" }),
        replyTo: h.guest.email,
        fromName: company.product,
        tag: "booking-refund-needed",
      });
    });
  } catch (err) {
    await reportError(err, { area: "booking", step: "refund-alert", bookingId: h.bookingId });
  }
}
