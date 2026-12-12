import type { ConversationRecord, GuestContact, Medium } from "../types";

export interface SendContext {
  conversation: ConversationRecord;
  guest: GuestContact | null;
  text: string;
  /** Kildens ID for siste innkommende melding (e-post: Message-ID for tråding). */
  replyToExternalId: string | null;
  /** Reserve-adresse for Reply-To (e-post). */
  replyTo?: string | null;
}

export interface MessageTransport {
  readonly medium: Medium;
  send(ctx: SendContext): Promise<{ externalMessageId: string | null }>;
}

export class TransportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TransportError";
  }
}
