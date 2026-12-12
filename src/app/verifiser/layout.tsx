import { notFound } from "next/navigation";
import { GuestShell } from "@/components/ops/GuestShell";
import { features } from "@/lib/features";

export const metadata = { title: "Bekreft identitet", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  if (!features.idCheck) notFound();
  return (
    <GuestShell badge="Sikker ID-sjekk" footer="Vi får bare navn og fødselsdato fra BankID. Fødselsnummeret ditt blir aldri lagret.">
      {children}
    </GuestShell>
  );
}
