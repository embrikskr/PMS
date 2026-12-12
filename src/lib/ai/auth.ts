export type AiCaller = { userId: string; orgId: string | null };

/**
 * Hvem kaller AI-endepunktet? AI-kall koster penger, så endepunktet må
 * kreve innlogget bruker.
 *
 * TODO(innlogging): bytt ut med ekte sesjonssjekk fra auth-laget når det er
 * på plass. Til da: åpent i utvikling, og i produksjon bare hvis
 * AI_DEV_OPEN=1 er satt eksplisitt.
 */
export async function getAiCaller(req: Request): Promise<AiCaller | null> {
  void req; // brukes når ekte sesjonssjekk kobles på
  if (process.env.NODE_ENV !== "production" || process.env.AI_DEV_OPEN === "1") {
    return { userId: "dev", orgId: null };
  }
  return null;
}
