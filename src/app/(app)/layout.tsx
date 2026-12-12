import type { Metadata } from "next";
import { AppShell } from "@/components/app/AppShell";
import { DataProvider } from "@/lib/app/store";
import { getRepo } from "@/lib/data";
import type { Snapshot } from "@/lib/data";
import { getLocale } from "@/i18n/server";
import { AppI18n } from "@/components/app/AppI18n";
import { company } from "@/lib/company";
import { reportError } from "@/lib/observability";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: `%s · ${company.product}` },
  robots: { index: false },
};

/** Henter dashbordets data. Returnerer null ved feil så vi kan vise en vennlig melding i stedet for en hvit side. */
async function loadSnapshot(): Promise<Snapshot | null> {
  try {
    return await (await getRepo()).snapshot();
  } catch (err) {
    // redirect() til innlogging/onboarding må boble videre
    if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_")) throw err;
    await reportError(err, { area: "other", source: "dashboard-layout" });
    return null;
  }
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [snapshot, locale] = await Promise.all([loadSnapshot(), getLocale()]);
  if (!snapshot) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-sand-50 p-6">
        <div className="max-w-md rounded-2xl border border-sand-200 bg-white p-8 text-center">
          <p className="font-display text-xl font-semibold">Vi fikk ikke hentet dataene dine</p>
          <p className="mt-2 text-sm text-muted">Det er en feil hos oss eller i forbindelsen. Ingenting er mistet. Prøv igjen om litt.</p>
          {/* Vanlig lenke: laster siden helt på nytt. */}
          <a href="/app" className="mt-6 inline-flex h-9 items-center rounded-xl bg-fjord-800 px-3.5 text-sm font-medium text-white shadow-sm hover:bg-fjord-700">
            Prøv igjen
          </a>
        </div>
      </main>
    );
  }
  return (
    <AppI18n locale={locale}>
      <DataProvider snapshot={snapshot}>
        <AppShell>{children}</AppShell>
      </DataProvider>
    </AppI18n>
  );
}
