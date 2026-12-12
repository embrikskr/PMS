/**
 * Kvittering på e-post til gjesten når betalingen er bekreftet. Handler bare om betalingen
 * (beløp, kvitteringsnummer, lenke): selve bookingbekreftelsen sendes av bookingmodulen.
 *
 * Slå av for en betaling med `sendReceipt: false` i createPaymentRequest(), f.eks. når
 * bookingbekreftelsen allerede inneholder kvitteringen. Sendes høyst én gang per betaling.
 */
import { company } from "@/lib/company";
import { emailLayout, escapeHtml, sendEmail } from "@/lib/email";
import { reportError } from "@/lib/observability";
import { appUrl } from "./config";
import { formatGuestDate, formatGuestMoney, lineLabel, payT } from "./i18n";
import { getPaymentStore } from "./store";
import type { Invoice, Payment, PaymentAccount } from "./types";

export const PAYMENT_RECEIPT_TAG = "payment-receipt";

/** Navnet gjesten kjenner verten under. */
export function hostName(account: Pick<PaymentAccount, "displayName" | "legalName">): string {
  return account.displayName?.trim() || account.legalName;
}

export function buildReceiptEmail(payment: Payment, account: PaymentAccount, invoice: Invoice | null) {
  const lang = payment.guestLang ?? "nb";
  const t = payT(lang);
  const host = hostName(account);
  const first = payment.guest.name.trim().split(/\s+/)[0] || payment.guest.name;
  const amount = formatGuestMoney(payment.capturedAmount || payment.amount, payment.currency, lang, { decimals: true });
  const url = `${appUrl()}/betal/${payment.id}/kvittering?lang=${lang}`;
  const stay = `${payment.stay.propertyName}, ${formatGuestDate(payment.stay.checkIn, lang)} – ${formatGuestDate(payment.stay.checkOut, lang)}`;
  const municipality = payment.quote.lodgingTax?.rule.municipality ?? null;
  const rows = payment.quote.lines.map((l) => ({ label: lineLabel(l, lang, municipality), value: formatGuestMoney(l.gross, payment.currency, lang, { decimals: true }) }));

  const text = [
    t.emailIntro(first, amount, host),
    "",
    `${t.emailStay}: ${stay}`,
    ...rows.map((r) => `${r.label}: ${r.value}`),
    `${t.total}: ${amount}`,
    invoice ? t.receiptNumber(invoice.number) : null,
    "",
    `${t.emailReceiptLink}: ${url}`,
    "",
    t.emailQuestions(host, account.email),
    `${t.seller}: ${account.legalName}${account.orgNumber ? `, ${t.orgNo} ${account.orgNumber}` : ""}`,
  ]
    .filter((l) => l !== null)
    .join("\n");

  const html = emailLayout(
    [
      `<p>${escapeHtml(t.emailIntro(first, amount, host))}</p>`,
      `<p><strong>${escapeHtml(t.emailStay)}:</strong> ${escapeHtml(stay)}</p>`,
      `<table style="width:100%;border-collapse:collapse;font-size:14px">${rows
        .map((r) => `<tr><td style="padding:4px 0">${escapeHtml(r.label)}</td><td style="padding:4px 0;text-align:right">${escapeHtml(r.value)}</td></tr>`)
        .join("")}<tr><td style="padding:8px 0 4px;border-top:1px solid #e7e1d5"><strong>${escapeHtml(t.total)}</strong></td><td style="padding:8px 0 4px;border-top:1px solid #e7e1d5;text-align:right"><strong>${escapeHtml(amount)}</strong></td></tr></table>`,
      invoice ? `<p style="color:#6b7775;font-size:13px">${escapeHtml(t.receiptNumber(invoice.number))}</p>` : "",
      `<p><a href="${escapeHtml(url)}">${escapeHtml(t.emailReceiptLink)}</a></p>`,
      `<p style="color:#6b7775;font-size:13px">${escapeHtml(t.emailQuestions(host, account.email))}<br>${escapeHtml(`${t.seller}: ${account.legalName}${account.orgNumber ? `, ${t.orgNo} ${account.orgNumber}` : ""}`)}</p>`,
    ].join(""),
    { title: t.emailTitle, footer: t.poweredBy(company.product) },
  );
  return { subject: t.emailSubject(payment.stay.propertyName), text, html, host };
}

/**
 * Sender kvitteringen hvis betalingen er trukket, gjesten har e-post, kvittering ikke er slått av
 * og den ikke er sendt før. Kaster aldri. `force` sender på nytt selv om den er sendt/slått av.
 */
export async function sendPaymentReceipt(payment: Payment, opts: { force?: boolean } = {}): Promise<{ sent: boolean; reason?: string }> {
  try {
    if (!payment.guest.email) return { sent: false, reason: "mangler e-post" };
    if (payment.capturedAmount <= 0) return { sent: false, reason: "ikke betalt" };
    if (!opts.force && payment.sendReceipt === false) return { sent: false, reason: "slått av" };
    const store = getPaymentStore();
    if (!opts.force && !(await store.claimReceipt(payment.id))) return { sent: false, reason: "allerede sendt" };
    const account = await store.getAccount(payment.organizationId);
    const invoice = (await store.listInvoices(payment.organizationId)).find((i) => i.paymentId === payment.id && i.kind !== "credit_note") ?? null;
    const mail = buildReceiptEmail(payment, account, invoice);
    const res = await sendEmail({
      to: payment.guest.email,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      fromName: mail.host,
      replyTo: account.email ?? undefined,
      tag: PAYMENT_RECEIPT_TAG,
    });
    if (!res.ok) await reportError(new Error(res.error ?? "Kvittering ble ikke sendt"), { area: "payments", step: "receipt", paymentId: payment.id });
    return { sent: res.ok, reason: res.ok ? undefined : "sending feilet" };
  } catch (err) {
    await reportError(err, { area: "payments", step: "receipt", paymentId: payment.id });
    return { sent: false, reason: "feil" };
  }
}
