import type { Metadata } from "next";
import { Database, KeyRound, Lock, ServerCog, ShieldCheck, UserCheck } from "lucide-react";
import { Container, PageHero } from "@/components/marketing/ui";
import { CtaBand } from "@/components/marketing/sections";

export const metadata: Metadata = { title: "Sikkerhet og personvern", description: "Data lagret i EU, kryptering og GDPR. Slik beskytter Birchstay dine og gjestenes data." };

export default function SecurityPage() {
  return (
    <>
      <PageHero eyebrow="Sikkerhet" title="Data om deg og gjestene dine lagres i EU." text="Du har ansvaret for gjestenes personopplysninger. Vi tar vår del av det på alvor." />
      <section className="py-16 sm:py-24">
        <Container className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: Database, t: "Lagret i EU", d: "Database og filer ligger i datasentre i EU." },
            { icon: Lock, t: "Kryptert", d: "All trafikk går over TLS, og data er kryptert når de lagres." },
            { icon: KeyRound, t: "Sikker innlogging", d: "Tofaktor, innlogging med Google eller Apple og BankID på veikartet." },
            { icon: UserCheck, t: "Roller og tilgang", d: "Hver bruker ser bare det de trenger, og alt logges." },
            { icon: ShieldCheck, t: "GDPR", d: "Databehandleravtale, innsyn, sletting og eksport av gjestedata." },
            { icon: ServerCog, t: "Sikkerhetskopier", d: "Daglige sikkerhetskopier med mulighet for gjenoppretting." },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="rounded-xl bg-white p-7 ring-1 ring-fjord-800/5">
              <Icon className="h-7 w-7 text-fjord-600" aria-hidden />
              <h2 className="mt-5 text-lg font-semibold text-fjord-900">{t}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{d}</p>
            </div>
          ))}
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
