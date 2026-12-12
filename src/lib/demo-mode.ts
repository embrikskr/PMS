import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * Demo-innlogging (fast demo-organisasjon, demo-lenkehemmelighet) er lov lokalt, når
 * FJORDLY_ALLOW_DEMO_AUTH=on, og når Supabase ikke er satt opp. Uten Supabase finnes det ingen
 * ekte data eller brukere, så en forhåndsvisning (f.eks. på Vercel) kan vise hele appen på demodata.
 */
export function demoAuthAllowed(): boolean {
  return (
    process.env.NODE_ENV !== "production" ||
    process.env.FJORDLY_ALLOW_DEMO_AUTH === "on" ||
    !isSupabaseConfigured
  );
}
