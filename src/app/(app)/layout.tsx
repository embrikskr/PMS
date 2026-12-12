import type { Metadata } from "next";
import { AppShell } from "@/components/app/AppShell";
import { DataProvider } from "@/lib/app/store";
import { getRepo } from "@/lib/data";
import { getLocale } from "@/i18n/server";
import { AppI18n } from "@/components/app/AppI18n";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s · Fjordly" },
  robots: { index: false },
};

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [snapshot, locale] = await Promise.all([(await getRepo()).snapshot(), getLocale()]);
  return (
    <AppI18n locale={locale}>
      <DataProvider snapshot={snapshot}>
        <AppShell>{children}</AppShell>
      </DataProvider>
    </AppI18n>
  );
}
