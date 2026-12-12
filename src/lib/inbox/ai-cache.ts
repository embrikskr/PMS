/**
 * Mellomlager i minnet for oversettelser og samtale-sammendrag i demomodus
 * (med Supabase lagres de i messages.translated_body og conversation_summaries).
 */
export interface ConversationSummary {
  summary: string;
  highlights: string[];
  openQuestions: string[];
  messageCount: number;
  updatedAt: string;
}

type Mem = { translations: Map<string, string>; summaries: Map<string, ConversationSummary> };
const g = globalThis as unknown as { __inboxAiCache?: Mem };

export function inboxAiCache(): Mem {
  return (g.__inboxAiCache ??= { translations: new Map(), summaries: new Map() });
}

/** Sammendraget er utdatert når det har kommet meldinger siden det ble laget. */
export function summaryIsStale(cached: Pick<ConversationSummary, "messageCount"> | null, messageCount: number): boolean {
  return !cached || cached.messageCount !== messageCount;
}

/** Sammendrag vises for samtaler med minst så mange meldinger. */
export const SUMMARY_MIN_MESSAGES = 8;
