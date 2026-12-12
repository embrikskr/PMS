import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetPasswordForm } from "@/components/auth/SimpleForms";
import { getUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Nytt passord" };

export default async function ResetPasswordPage() {
  // Lenken fra e-posten logger brukeren inn via /auth/callback før denne siden vises.
  if (isSupabaseConfigured && !(await getUser())) redirect("/logg-inn?feil=lenke");
  return (
    <AuthShell title="Lag nytt passord" subtitle="Velg et passord på minst 8 tegn.">
      <ResetPasswordForm />
    </AuthShell>
  );
}
