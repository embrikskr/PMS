import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { OnboardingForm } from "@/components/auth/SimpleForms";
import { getCurrentOrg, getUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kom i gang" };

/** For brukere uten organisasjon (f.eks. etter Google-innlogging). */
export default async function OnboardingPage() {
  const user = await getUser();
  if (!user) redirect("/logg-inn");
  if (await getCurrentOrg()) redirect("/app");
  const firstName = String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? "").split(" ")[0];
  return (
    <AuthShell
      title={firstName ? `Hei, ${firstName}!` : "Velkommen!"}
      subtitle="Hva heter utleievirksomheten din? Du kan endre det senere."
    >
      <OnboardingForm defaultName={firstName ? `${firstName} sin utleie` : undefined} />
    </AuthShell>
  );
}
