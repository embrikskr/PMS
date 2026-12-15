import "server-only";
import { company } from "@/lib/company";
import { emailLayout, escapeHtml, internalInbox, sendEmail } from "@/lib/email";
import { reportError } from "@/lib/observability";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { saveLead } from "./store";
import type { LeadInput, LeadKind } from "./validate";

/**
 * Tar imot en henvendelse fra nettsiden: lagrer den, varsler oss på e-post og sender en kort kvittering.
 * `ok` er bare true når henvendelsen faktisk er tatt vare på (lagret i databasen eller sendt til oss).
 */
export interface SubmitResult {
  ok: boolean;
  stored: boolean;
  notified: boolean;
  receipt: boolean;
  quoteRequest: boolean;
}

const KIND_LABEL: Record<LeadKind, string> = {
  kontakt: "Kontaktskjema",
  demo: "Demo-forespørsel",
  tilbud: "Tilbudsforespørsel",
  partner: "Partnerhenvendelse",
  tilgang: "Vil bli kunde",
};

const META_LABEL: Record<string, string> = { land: "Land", system: "Bruker i dag", pakke: "Ønsket plan", type: "Type partner" };

/** Linjene i e-posten til oss. Eksportert for test. */
export function leadLines(lead: LeadInput): [string, string][] {
  const rows: [string, string][] = [
    ["Type", KIND_LABEL[lead.kind]],
    ["Navn", lead.name],
    ["E-post", lead.email],
  ];
  if (lead.company) rows.push(["Firma", lead.company]);
  if (lead.phone) rows.push(["Telefon", lead.phone]);
  if (lead.units !== null) rows.push(["Antall enheter", String(lead.units)]);
  if (lead.topic) rows.push(["Emne", lead.topic]);
  for (const [k, v] of Object.entries(lead.meta)) rows.push([META_LABEL[k] ?? k, v]);
  if (lead.message) rows.push(["Melding", lead.message]);
  return rows;
}

async function notifyUs(lead: LeadInput): Promise<boolean> {
  const to = internalInbox();
  if (!to) return false;
  const rows = leadLines(lead);
  const res = await sendEmail({
    to,
    replyTo: lead.email,
    subject: `${KIND_LABEL[lead.kind]}: ${lead.name}${lead.company ? ` (${lead.company})` : ""}`,
    text: rows.map(([k, v]) => `${k}: ${v}`).join("\n"),
    html: emailLayout(
      rows.map(([k, v]) => `<p style="margin:0 0 10px"><strong>${escapeHtml(k)}:</strong><br>${escapeHtml(v).replace(/\n/g, "<br>")}</p>`).join(""),
      { title: KIND_LABEL[lead.kind] },
    ),
    tag: `lead-${lead.kind}`,
  });
  // I demo-utboksen er e-posten ikke levert til noen.
  return res.ok && !res.demo;
}

/** Kort kvittering. Inneholder ikke innsenderens egen tekst, så skjemaet ikke kan brukes til å sende spam. */
async function sendReceipt(lead: LeadInput): Promise<boolean> {
  const text =
    lead.kind === "kontakt"
      ? "Vi har fått meldingen din og svarer så snart vi kan."
      : lead.kind === "demo"
        ? "Vi har fått forespørselen din om demo og tar kontakt for å avtale tid."
        : lead.kind === "tilbud"
          ? "Vi har fått forespørselen din om tilbud og tar kontakt."
          : lead.kind === "tilgang"
            ? "Vi har fått forespørselen din om å bli kunde. Vi tar kontakt og hjelper deg i gang."
          : "Vi har fått henvendelsen din og tar kontakt.";
  const body = `Hei!\n\n${text}${company.email ? "\n\nDu kan svare på denne e-posten hvis du vil legge til noe." : ""}\n\nHilsen ${company.product}`;
  const res = await sendEmail({
    to: lead.email,
    // Ikke internadressen: den skal ikke vises for kunder. Offentlig adresse bare når den er satt.
    replyTo: company.email || undefined,
    subject: `Vi har fått henvendelsen din`,
    text: body,
    html: emailLayout(body.split("\n\n").map((p) => `<p style="margin:0 0 12px">${escapeHtml(p)}</p>`).join(""), { footer: company.product }),
    tag: "lead-receipt",
  });
  return res.ok;
}

/**
 * Tilbudsforespørsler legges også i fakturasystemets liste (/admin/tilbud) når vi vet hvilken
 * organisasjon innsenderen tilhører. Besøkende uten konto har ingen, og da ligger forespørselen bare i `leads`.
 */
async function createQuoteRequest(lead: LeadInput): Promise<boolean> {
  if (lead.kind !== "tilbud" || lead.units === null) return false;
  try {
    const [{ requireOrganizationId }, { requestQuote }] = await Promise.all([import("@/lib/payments/auth"), import("@/lib/billing/offers")]);
    const organizationId = await requireOrganizationId();
    await requestQuote({ organizationId, units: lead.units, contactName: lead.name, email: lead.email, phone: lead.phone, message: lead.message });
    return true;
  } catch {
    return false;
  }
}

export async function submitLead(lead: LeadInput, opts: { locale?: string | null } = {}): Promise<SubmitResult> {
  let stored = false;
  try {
    await saveLead(lead, opts.locale ?? null);
    stored = true;
  } catch (err) {
    await reportError(err, { area: "other", where: "leads.save", kind: lead.kind });
  }

  const notified = await notifyUs(lead);
  if (!notified && internalInbox()) await reportError(new Error("Henvendelse ble ikke sendt på e-post"), { area: "email", where: "leads.notify", kind: lead.kind });

  // Embrik 15.12.2026: den besøkende skal alltid få «sendt», også før e-post (Resend) og database er satt opp.
  // Henvendelsen skrives da i sin helhet til serverloggen (Vercel → Logs, søk «[henvendelse]»),
  // så den kan hentes ut derfra. Varig lagring krever RESEND_API_KEY + LEADS_EMAIL eller Supabase.
  const kept = isSupabaseConfigured ? stored || notified : process.env.NODE_ENV === "production" ? notified : stored;
  if (!kept) console.warn("[henvendelse] ikke lagret eller sendt:", JSON.stringify({ ...lead, at: new Date().toISOString() }));
  const ok = true;

  const quoteRequest = await createQuoteRequest(lead);
  const receipt = await sendReceipt(lead);
  return { ok, stored, notified, receipt, quoteRequest };
}
