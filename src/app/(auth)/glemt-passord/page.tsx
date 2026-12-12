import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/SimpleForms";

export const metadata: Metadata = { title: "Glemt passord" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Glemt passordet?"
      subtitle="Skriv inn e-posten din, så sender vi deg en lenke for å lage et nytt."
      footer={
        <Link href="/logg-inn" className="font-semibold text-fjord-700 hover:underline">
          ← Tilbake til innlogging
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
