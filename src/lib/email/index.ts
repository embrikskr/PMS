import "server-only";
import { reportError } from "@/lib/observability";

/**
 * Felles utgående e-post (bekreftelser, varsler, skjema fra nettsiden). Bare sending, ingen innboks.
 * Leverandør velges av miljøvariabler: RESEND_API_KEY eller POSTMARK_SERVER_TOKEN.
 * Uten nøkkel (demo/lokalt) legges e-posten i en utboks i minnet og skrives til loggen.
 * Kaster aldri: sjekk `ok` på svaret.
 */
export interface EmailMessage {
  to: string | string[];
  subject: string;
  /** Ren tekst. Påkrevd, brukes også som reserve for HTML. */
  text: string;
  html?: string;
  replyTo?: string;
  /** Avsendernavn, f.eks. vertens firmanavn. Adressen er alltid EMAIL_FROM. */
  fromName?: string;
  /** Kort merkelapp til logg/feilsøking, f.eks. "booking-confirmation". */
  tag?: string;
}

export interface EmailResult {
  ok: boolean;
  id?: string;
  /** true når ingen leverandør er satt opp og e-posten bare ble lagt i demo-utboksen. */
  demo?: boolean;
  error?: string;
}

export interface SentEmail extends EmailMessage {
  at: string;
}

const g = globalThis as unknown as { __emailOutbox?: SentEmail[] };
const outbox = (g.__emailOutbox ??= []);

/** Demo-utboks (nyeste først). Brukes i tester og for å vise «sendt» i demomodus. */
export function demoOutbox(): SentEmail[] {
  return [...outbox].reverse();
}
export function clearDemoOutbox() {
  outbox.length = 0;
}

export function emailProvider(): "resend" | "postmark" | "demo" {
  if (process.env.RESEND_API_KEY) return "resend";
  if (process.env.POSTMARK_SERVER_TOKEN) return "postmark";
  return "demo";
}

function fromAddress(name?: string) {
  const raw = process.env.EMAIL_FROM || "Northguest <no-reply@example.com>";
  const addr = raw.match(/<([^>]+)>/)?.[1] ?? raw;
  const display = (name ?? raw.match(/^(.*?)\s*</)?.[1] ?? "").replace(/["<>\r\n]/g, "").trim();
  return display ? `${display} <${addr}>` : addr;
}

export function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Enkel, nøytral HTML-ramme rundt ren tekst eller ferdig HTML-innhold. */
export function emailLayout(bodyHtml: string, opts: { title?: string; footer?: string } = {}) {
  return `<!doctype html><html><body style="margin:0;background:#f6f4ef;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1f2a2e">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
<div style="background:#fff;border:1px solid #e7e1d5;border-radius:12px;padding:28px">
${opts.title ? `<h1 style="font-size:20px;margin:0 0 16px">${escapeHtml(opts.title)}</h1>` : ""}
<div style="font-size:15px;line-height:1.6">${bodyHtml}</div>
</div>
${opts.footer ? `<p style="font-size:12px;color:#6b7775;text-align:center;margin:16px 0 0">${escapeHtml(opts.footer)}</p>` : ""}
</div></body></html>`;
}

export async function sendEmail(msg: EmailMessage): Promise<EmailResult> {
  const to = (Array.isArray(msg.to) ? msg.to : [msg.to]).map((s) => s.trim()).filter(Boolean);
  if (!to.length) return { ok: false, error: "Mangler mottaker" };
  const provider = emailProvider();
  const from = fromAddress(msg.fromName);
  try {
    if (provider === "resend") {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
        body: JSON.stringify({ from, to, subject: msg.subject, text: msg.text, html: msg.html, reply_to: msg.replyTo, tags: msg.tag ? [{ name: "type", value: msg.tag }] : undefined }),
      });
      const json = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
      if (!res.ok) throw new Error(json.message ?? `Resend ${res.status}`);
      return { ok: true, id: json.id };
    }
    if (provider === "postmark") {
      const res = await fetch("https://api.postmarkapp.com/email", {
        method: "POST",
        headers: { accept: "application/json", "content-type": "application/json", "x-postmark-server-token": process.env.POSTMARK_SERVER_TOKEN! },
        body: JSON.stringify({ From: from, To: to.join(","), Subject: msg.subject, TextBody: msg.text, HtmlBody: msg.html, ReplyTo: msg.replyTo, Tag: msg.tag, MessageStream: "outbound" }),
      });
      const json = (await res.json().catch(() => ({}))) as { MessageID?: string; Message?: string; ErrorCode?: number };
      if (!res.ok || json.ErrorCode) throw new Error(json.Message ?? `Postmark ${res.status}`);
      return { ok: true, id: json.MessageID };
    }
    outbox.push({ ...msg, to, at: new Date().toISOString() });
    if (outbox.length > 200) outbox.shift();
    if (process.env.NODE_ENV !== "test") console.info(`[e-post demo] til ${to.join(", ")}: ${msg.subject}`);
    return { ok: true, demo: true };
  } catch (err) {
    await reportError(err, { area: "email", tag: msg.tag, subject: msg.subject });
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/** Adressen interne varsler (skjema fra nettsiden, feil) sendes til. */
export function internalInbox(): string | null {
  return process.env.LEADS_EMAIL || process.env.ALERT_EMAIL || null;
}
