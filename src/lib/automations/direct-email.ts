/**
 * Gjester som har booket direkte har ingen kanal å få meldinger gjennom. Automatiske meldinger til dem
 * sendes derfor som e-post (sendEmail), og lagres i samtalen så verten ser hva som gikk ut.
 * Kanalgjester (Airbnb, Booking.com …) går som før via kanalen.
 */
import { emailLayout, escapeHtml, sendEmail } from "@/lib/email";
import type { AutomationSink, SinkMessage } from "./engine";

export interface GuestEmailOptions {
  /** Svar-til-adressen (vertens kontakt-e-post). */
  replyTo(): Promise<string | undefined>;
  /** Lagrer meldingen som sendt i innboksen uten å sende den en gang til. */
  record(m: SinkMessage): Promise<{ ref?: string | null }>;
  /** Er SMS satt opp? Hvis ikke går også SMS-maler til direktegjester som e-post. */
  smsConfigured?: boolean;
}

export function goesByEmail(m: SinkMessage, smsConfigured = false): boolean {
  if (m.draft || !m.booking || m.booking.channel !== "direct" || !m.guest?.email) return false;
  return m.medium !== "sms" || !smsConfigured;
}

const linkify = (html: string) => html.replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" style="color:#255fac">$1</a>');

export function withGuestEmail<S extends AutomationSink>(sink: S, opts: GuestEmailOptions): S {
  const original = sink.sendMessage.bind(sink);
  sink.sendMessage = async (m) => {
    if (!goesByEmail(m, opts.smsConfigured)) return original(m);
    // Direktebookinger får allerede en egen bekreftelse med kvittering når betalingen er gjennomført.
    if (m.preset === "booking_confirmation") return { ref: null, note: "Hoppet over: gjesten har fått bookingbekreftelsen på e-post" };
    const org = m.orgName?.trim() || undefined;
    const subject = m.subject?.trim() || [m.property?.name, org].filter(Boolean).join(" · ") || "Melding om oppholdet ditt";
    const res = await sendEmail({
      to: m.guest!.email!,
      subject,
      text: m.body,
      html: emailLayout(linkify(escapeHtml(m.body)).replace(/\n/g, "<br>"), { footer: org }),
      replyTo: await opts.replyTo().catch(() => undefined),
      fromName: org,
      tag: "automation",
    });
    if (!res.ok) throw new Error(`E-post til gjesten feilet: ${res.error ?? "ukjent feil"}`);
    const saved = await opts.record({ ...m, medium: "email" }).catch(() => ({ ref: null }));
    return { ref: saved.ref ?? res.id ?? null, note: res.demo ? "E-post til gjesten lagt i demo-utboksen (sendes ikke på ekte)" : "E-post sendt til gjesten" };
  };
  return sink;
}
