import type { Metadata } from "next";
import { AppShell } from "@/components/app/AppShell";
import { DataProvider } from "@/lib/app/store";
import { getRepo } from "@/lib/data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s · Fjordly" },
  robots: { index: false },
};

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const snapshot = await (await getRepo()).snapshot();
  return (
    <DataProvider snapshot={snapshot}>
      <AppShell>{children}</AppShell>
    </DataProvider>
  );
}
