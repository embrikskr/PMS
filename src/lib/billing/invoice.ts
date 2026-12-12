/**
 * Fakturaer, kvitteringer og kreditnotaer for gjestebetalinger.
 * Følger kravene i bokføringsforskriften § 5-1-1 til 5-1-4: nummer, dato, selger med org.nr.
 * (og «MVA» når registrert), kjøper, ytelsens art og omfang, leveringstidspunkt, beløp ekskl.
 * mva, mva per sats og totalt.
 */
import type { Invoice, InvoiceLine, Payment, PaymentAccount, TaxSettings } from "@/lib/payments/types";
import { splitRefundByVat } from "./tax";

export function sellerOrgNumberText(account: PaymentAccount, vatRegistered: boolean): string | null {
  if (!account.orgNumber) return null;
  return `Org.nr. ${account.orgNumber}${vatRegistered ? " MVA" : ""}`;
}

function nbDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric" });
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function buildInvoiceFromPayment(args: {
  id: string;
  number: string;
  kind: "invoice" | "receipt";
  payment: Payment;
  account: PaymentAccount;
  tax: TaxSettings;
  dueInDays?: number;
}): Invoice {
  const { payment, account, tax } = args;
  const q = payment.quote;
  const lines: InvoiceLine[] = q.lines.map((l) => ({
    description: l.description,
    quantity: l.quantity,
    unitNet: Math.round(l.net / (l.quantity || 1)),
    net: l.net,
    vatRate: l.vatRate,
    vat: l.vat,
    gross: l.gross,
  }));
  const issueDate = today();
  let dueDate: string | null = null;
  if (args.kind === "invoice") {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + (args.dueInDays ?? 14));
    dueDate = d.toISOString().slice(0, 10);
  }
  return {
    id: args.id,
    organizationId: payment.organizationId,
    paymentId: payment.id,
    bookingId: payment.bookingId,
    kind: args.kind,
    creditsInvoiceId: null,
    number: args.number,
    issueDate,
    dueDate,
    currency: payment.currency,
    seller: {
      name: account.legalName,
      orgNumber: account.orgNumber,
      vatRegistered: tax.vatRegistered,
      address: account.address,
      email: account.email,
      bankAccount: account.bankAccount,
    },
    buyer: { ...payment.guest },
    lines,
    netTotal: q.netTotal,
    vatTotal: q.vatTotal,
    grossTotal: q.grossTotal,
    vatByRate: q.vatByRate,
    vatLabel: q.vatLabel,
    paidAmount: args.kind === "receipt" ? payment.capturedAmount : 0,
    note: `Opphold ${payment.stay.propertyName}${payment.stay.unitName ? `, ${payment.stay.unitName}` : ""}, ${nbDate(payment.stay.checkIn)} til ${nbDate(payment.stay.checkOut)} (${payment.stay.nights} netter, ${payment.stay.guests} gjester).`,
    createdAt: new Date().toISOString(),
  };
}

/** Kreditnota for en refusjon. Beløpene er negative, og mva fordeles på satsene i originalen. */
export function buildCreditNote(args: {
  id: string;
  number: string;
  original: Invoice;
  payment: Payment;
  refundAmount: number;
  reason: string;
}): Invoice {
  const { original, payment, refundAmount } = args;
  const full = refundAmount >= original.grossTotal;
  let lines: InvoiceLine[];
  let byRate: Invoice["vatByRate"];
  if (full) {
    lines = original.lines.map((l) => ({
      ...l,
      quantity: -l.quantity,
      net: -l.net,
      vat: -l.vat,
      gross: -l.gross,
    }));
    byRate = original.vatByRate.map((r) => ({ rate: r.rate, net: -r.net, vat: -r.vat }));
  } else {
    const parts = splitRefundByVat(payment.quote, refundAmount);
    byRate = parts.map((p) => ({ rate: p.rate, net: -p.net, vat: -p.vat }));
    lines = parts
      .filter((p) => p.net + p.vat > 0)
      .map((p) => ({
        description: `Delvis refusjon${parts.length > 1 ? ` (${Math.round(p.rate * 1000) / 10} % ${original.vatLabel.toLowerCase()})` : ""}: ${args.reason}`,
        quantity: 1,
        unitNet: -p.net,
        net: -p.net,
        vatRate: p.rate,
        vat: -p.vat,
        gross: -(p.net + p.vat),
      }));
  }
  return {
    ...original,
    id: args.id,
    kind: "credit_note",
    creditsInvoiceId: original.id,
    number: args.number,
    issueDate: today(),
    dueDate: null,
    lines,
    netTotal: lines.reduce((s, l) => s + l.net, 0),
    vatTotal: lines.reduce((s, l) => s + l.vat, 0),
    grossTotal: lines.reduce((s, l) => s + l.gross, 0),
    vatByRate: byRate,
    paidAmount: 0,
    note: `Kreditnota for ${original.number}. Årsak: ${args.reason}`,
    createdAt: new Date().toISOString(),
  };
}
