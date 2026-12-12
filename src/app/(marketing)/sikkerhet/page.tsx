import type { Metadata } from "next";
import Link from "next/link";
import { Bot, KeyRound, Lock, ShieldCheck, UserCheck, Building2 } from "lucide-react";
import { Container, PageHero } from "@/components/marketing/ui";
import { CtaBand } from "@/components/marketing/sections";
import { company } from "@/lib/company";

export const metadata: Metadata = { title: "Sikkerhet og personvern", description: `Slik behandler ${company.product} dine og gjestenes data: tilgangsstyring, kryptert trafikk, databehandleravtale og underleverandører.` };

export default function SecurityPage() {
  return (
    <>
      <PageHero eyebrow="Sikkerhet" title="Slik tar vi vare på dataene dine." text="Du har ansvaret for gjestenes personopplysninger. Her står det hva vi gjør, uten å love mer enn vi har." />
      <section className="py-16 sm:py-24">
        <Container className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: Lock, t: "Kryptert trafikk", d: "All trafikk mellom deg, gjestene og tjenesten går over HTTPS (TLS)." },
            { icon: KeyRound, t: "Innlogging", d: "Logg inn med e-post og passord, eller med Google." },
            { icon: UserCheck, t: "Roller og tilgang", d: "Du velger hva hver bruker får se. Renholdere ser oppgavene sine, ikke økonomien." },
            { icon: ShieldCheck, t: "GDPR", d: "Vi er databehandler for gjestedataene dine, og avtalen ligger åpent ute." },
            { icon: Building2, t: "Underleverandører", d: "Vi lister hvem som behandler data for oss, hva de gjør og hvor." },
            { icon: Bot, t: "AI", d: "Los bruker Claude fra Anthropic. Gjesteopplysninger brukes ikke til å trene modeller." },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="rounded-lg bg-white p-7 ring-1 ring-fjord-800/5">
              <Icon className="h-7 w-7 text-fjord-600" aria-hidden />
              <h2 className="mt-5 text-lg font-semibold text-fjord-900">{t}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{d}</p>
            </div>
          ))}
        </Container>
        <Container className="mt-10">
          <p className="text-sm text-muted">
            Les mer i{" "}
            <Link href="/personvern" className="font-medium text-fjord-700 underline">personvernerklæringen</Link>,{" "}
            <Link href="/databehandleravtale" className="font-medium text-fjord-700 underline">databehandleravtalen</Link> og{" "}
            <Link href="/underleverandorer" className="font-medium text-fjord-700 underline">listen over underleverandører</Link>.
          </p>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
