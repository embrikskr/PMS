import { emailLayout, escapeHtml, sendEmail } from "@/lib/email";
import { TransportError, type MessageTransport } from "./transport";

/**
 * Svar til direktebooking-gjester som vanlig e-post via felles sendEmail().
 * Vi har ingen e-postinnboks: Reply-To er vertens kontakt-e-post, så svar fra
 * gjesten havner hos verten.
 */
export function createHostEmailTransport(lookupOrg: (organizationId: string) => Promise<{ name: string | null; email: string | null } | null>): MessageTransport {
  return {
    medium: "email",
    async send({ conversation, guest, text, replyTo }) {
      if (!guest?.email) throw new TransportError("Gjesten har ingen e-postadresse");
      const org = await lookupOrg(conversation.organizationId);
      const reply = org?.email || replyTo || null;
      if (!reply) throw new TransportError("Legg inn en kontakt-e-post under Innstillinger først, slik at gjesten kan svare deg.");
      const name = org?.name || "Verten";
      const subject = conversation.subject ? (conversation.subject.toLowerCase().startsWith("re:") ? conversation.subject : `Re: ${conversation.subject}`) : `Melding fra ${name}`;
      const html = emailLayout(`<p style="white-space:pre-wrap">${escapeHtml(text)}</p>`, {
        title: subject,
        footer: `Svar på denne e-posten for å nå ${escapeHtml(name)}.`,
      });
      const res = await sendEmail({ to: guest.email, subject, text, html, replyTo: reply, fromName: name, tag: "inbox-reply" });
      if (!res.ok) throw new TransportError(`E-post feilet: ${res.error ?? "ukjent feil"}`);
      if (res.demo) throw new TransportError("E-post er ikke satt opp ennå (mangler RESEND_API_KEY eller POSTMARK_SERVER_TOKEN), så meldingen ble ikke sendt.");
      return { externalMessageId: res.id ? `mail:${res.id}` : null };
    },
  };
}
