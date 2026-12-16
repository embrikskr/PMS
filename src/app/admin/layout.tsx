import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { requirePlatformAdmin } from "@/lib/billing/admin";
import { countNewLeads } from "@/lib/leads/store";
import { AdminNav } from "./AdminNav";

export const metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Antall nye forespørsler til menyen. 0 hvis du ikke er admin eller oppslaget feiler. */
async function newLeads(): Promise<number> {
  try {
    await requirePlatformAdmin();
    return await countNewLeads();
  } catch {
    return 0;
  }
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const count = await newLeads();
  return (
    <div className="min-h-screen bg-sand-50">
      <header className="border-b border-sand-200 bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Link href="/admin" className="flex shrink-0 items-center gap-2">
            <Logo />
            <span className="text-xs font-medium tracking-wide text-muted uppercase">Admin</span>
          </Link>
          <AdminNav newLeads={count} />
          <Link href="/app" className="ml-auto hidden shrink-0 text-sm text-muted hover:text-fjord-900 sm:block">
            Til appen
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
