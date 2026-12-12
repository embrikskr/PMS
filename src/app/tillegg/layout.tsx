import { GuestShell } from "@/components/ops/GuestShell";

export const metadata = { title: "Tillegg til oppholdet", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <GuestShell badge="Bestill før ankomst" footer="Du betaler med Vipps MobilePay, Swish eller kort. Utleier får beskjed med en gang.">
      {children}
    </GuestShell>
  );
}
