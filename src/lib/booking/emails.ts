/**
 * Utgående e-post for direktebooking: bekreftelse til gjesten (på gjestens språk),
 * varsel til verten om ny booking, og varsel når en sen betaling må refunderes.
 * Hver e-post sendes bare én gang per booking (flagg på holdet), også ved gjentatte webhooks.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { company } from "@/lib/company";
import { emailLayout, escapeHtml, sendEmail } from "@/lib/email";
import { ct } from "@/lib/checkin/i18n";
import { checkinLinkIfRequired } from "@/lib/checkin/service";
import { guideUrl, publishedGuideToken } from "@/lib/guidebook/public";
import { reportError } from "@/lib/observability";
import { CANCELLATION_POLICIES, describePolicy, isPolicyId } from "@/lib/payments/policies";
import { getCancellationPolicy } from "@/lib/payments/policy-store";
import { describeProtection } from "@/lib/payments/protection";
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

/** «Du må bekrefte identiteten …» osv. for eiendommen. */
async function checkinLines(h: HoldRecord): Promise<string[]> {
  const { getRequirements } = await import("@/lib/checkin/service");
  const req = await getRequirements(h.organizationId, (await context(h))?.listing.propertyId ?? h.listingId);
  const tc = ct(h.lang);
  return [...(req.requireId ? [tc.beforeId] : []), ...(req.requireContract ? [tc.beforeContract] : []), tc.beforeUnlock];
}

async function policyLines(h: HoldRecord) {
  const policy = isPolicyId(h.policyId) ? CANCELLATION_POLICIES[h.policyId] : await getCancellationPolicy(h.organizationId, h.listingId);
  return describePolicy(policy, h.lang);
}

/** Skadegebyr eller depositum slik det ble avtalt på betalingen, forklart på gjestens språk. */
async function protectionLines(h: HoldRecord): Promise<string[]> {
  if (!h.paymentId) return [];
  try {
    const { getPaymentStore } = await import("@/lib/payments/store");
    const prot = (await getPaymentStore().getPayment(h.paymentId))?.protection;
    if (!prot) return [];
    return describeProtection({ mode: prot.deposit ? "deposit" : prot.damageFee > 0 ? "fee" : "none", deposit: prot.deposit, feeAmount: prot.damageFee }, h.lang, h.currency);
  } catch {
    return [];
  }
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
  // Krever eiendommen ID-sjekk eller leiekontrakt, får gjesten innsjekklenken i stedet for guiden.
  const checkin = await checkinLinkIfRequired(h.organizationId, h.bookingId, h.lang).catch(() => null);
  const guide = checkin ? null : token ? guideUrl(token, h.portalToken) : null;
  const tc = ct(h.lang);
  const checkinText = checkin ? [tc.beforeTitle, ...(await checkinLines(h))] : [];
  const policy = await policyLines(h);
  const protection = await protectionLines(h);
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
    ...protection.map((l) => `  ${l}`),
    ...(guide ? ["", `${t.mailGuide}: ${guide}`] : []),
    ...(checkin ? ["", `${checkinText[0]}:`, ...checkinText.slice(1).map((l) => `  ${l}`), `  ${checkin}`] : []),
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
      `<h2 style="font-size:16px;margin:20px 0 6px">${e(t.cancellationTitle)}</h2><ul style="margin:0;padding-left:18px">${[...policy, ...protection].map((l) => `<li>${e(l)}</li>`).join("")}</ul>`,
      guide ? `<p style="margin-top:20px"><a href="${e(guide)}" style="color:#22426d;font-weight:600">${e(t.mailGuide)}</a></p>` : "",
      checkin
        ? `<h2 style="font-size:16px;margin:20px 0 6px">${e(checkinText[0])}</h2><ul style="margin:0;padding-left:18px">${checkinText.slice(1).map((l) => `<li>${e(l)}</li>`).join("")}</ul><p style="margin-top:12px"><a href="${e(checkin)}" style="display:inline-block;background:#22426d;color:#fff;padding:10px 16px;border-radius:8px;font-weight:600;text-decoration:none">${e(tc.pageTitle)}</a></p>`
        : "",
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

/**
 * Betalingen kom etter at reservasjonen utløp, datoene er tatt, og den automatiske refusjonen
 * gikk ikke gjennom: verten må refundere selv. `claimed`: kalleren har allerede tatt flagget.
 */
export async function alertRefundNeeded(h: HoldRecord, paymentId: string, opts: { claimed?: boolean } = {}): Promise<void> {
  try {
    const run = opts.claimed ? (send: () => Promise<unknown>) => send() : (send: () => Promise<{ ok: boolean; error?: string } | null>) => once(h, "refundAlertAt", "booking-refund-needed", send);
    await run(async () => {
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
        "Bookingen er IKKE bekreftet. Den automatiske refusjonen gikk ikke gjennom, så beløpet må refunderes til gjesten manuelt.",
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

/**
 * Sen betaling er refundert automatisk: gjesten får beskjed på sitt språk, verten får en kort melding.
 * Kaster aldri (refusjonen er allerede gjort).
 */
export async function sendLateRefundEmails(h: HoldRecord, refundedMinor: number): Promise<void> {
  try {
    const ctx = await context(h);
    const hostTo = ctx ? await hostEmail(ctx.site) : null;
    const name = ctx?.listing.name ?? h.bookingCode;
    const t = bt(h.lang);
    const amount = fmtMoney(refundedMinor, h.currency, h.lang, { decimals: refundedMinor % 100 !== 0 });
    const guestText = [t.mailHi(h.guest.name.split(" ")[0]), "", t.lateRefundBody(name, amount), "", `${t.mailCode}: ${h.bookingCode}`, "", t.mailRegards, ctx?.site.name ?? company.product].join("\n");
    const guest = await sendEmail({
      to: h.guest.email,
      subject: t.lateRefundSubject(name),
      text: guestText,
      html: emailLayout(escapeHtml(guestText).replace(/\n/g, "<br>"), { title: t.lateRefundSubject(name), footer: t.poweredBy(company.product) }),
      replyTo: hostTo ?? undefined,
      fromName: ctx?.site.name ?? company.product,
      tag: "booking-late-refund",
    });
    if (!guest.ok) await reportError(new Error(guest.error ?? "Sending feilet"), { area: "booking", step: "late-refund-guest-mail", bookingId: h.bookingId });
    if (!hostTo) return;
    const hostText = [
      `En gjest betalte for ${name} etter at reservasjonen var utløpt, og datoene var i mellomtiden booket av noen andre.`,
      "",
      `Bookingen er ikke bekreftet, og ${fmtMoney(refundedMinor, h.currency, "nb")} er refundert automatisk til gjesten. Du trenger ikke gjøre noe.`,
      "",
      `Gjest: ${h.guest.name} (${h.guest.email})`,
      `Datoer: ${fmtDate(h.checkIn, "nb")} til ${fmtDate(h.checkOut, "nb")}`,
      `Bookingkode: ${h.bookingCode}`,
      "",
      `Se betalingen: ${siteUrl()}/app/betalinger`,
    ].join("\n");
    const host = await sendEmail({
      to: hostTo,
      subject: `Refundert automatisk: betaling etter utløpt reservasjon (${h.bookingCode})`,
      text: hostText,
      html: emailLayout(escapeHtml(hostText).replace(/\n/g, "<br>"), { title: "Sen betaling er refundert" }),
      replyTo: h.guest.email,
      fromName: company.product,
      tag: "booking-late-refund-host",
    });
    if (!host.ok) await reportError(new Error(host.error ?? "Sending feilet"), { area: "booking", step: "late-refund-host-mail", bookingId: h.bookingId });
  } catch (err) {
    await reportError(err, { area: "booking", step: "late-refund-emails", bookingId: h.bookingId });
  }
}
