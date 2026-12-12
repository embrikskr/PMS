import { GuestShell } from "@/components/ops/GuestShell";

export const metadata = { title: "Bekreft identitet", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <GuestShell badge="Sikker ID-sjekk" footer="Vi får bare navn og fødselsdato fra BankID. Fødselsnummeret ditt blir aldri lagret.">
      {children}
    </GuestShell>
  );
}
