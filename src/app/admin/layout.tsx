import Link from "next/link";
import { signOut } from "@/app/(auth)/actions";
import { Logo } from "@/components/brand/Logo";
import { envChecks, missingRequired } from "@/lib/admin/system";
import { ownerSession, requirePlatformAdmin } from "@/lib/billing/admin";
import { countNewLeads } from "@/lib/leads/store";
import { AdminNav } from "./AdminNav";

export const metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Hvem er innlogget, og tall til menyen. null hvis du ikke er admin (innloggingssiden). */
async function adminContext() {
  try {
    await requirePlatformAdmin();
  } catch {
    return null;
  }
  const [leads, owner] = await Promise.all([countNewLeads().catch(() => 0), ownerSession()]);
  return { leads, email: owner?.email ?? null, problems: missingRequired(envChecks()) };
}

/** Northguest-admin: sidemeny og nettsidens rolige stil (.site: nøytrale farger, skarpe hjørner). */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const ctx = await adminContext();
  if (!ctx) {
    return (
      <div className="site min-h-screen bg-sand-100">
        <main className="mx-auto max-w-6xl p-4 sm:p-8">{children}</main>
      </div>
    );
  }
  return (
    <div className="site min-h-screen bg-sand-100 lg:flex">
      <aside className="border-b border-sand-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-b-0">
        <Link href="/admin" className="flex h-14 items-center gap-2 px-5">
          <Logo />
          <span className="text-[11px] font-medium tracking-wide text-muted uppercase">Admin</span>
        </Link>
        <div className="px-2 pb-3 lg:flex-1 lg:overflow-y-auto lg:pt-2">
          <AdminNav newLeads={ctx.leads} problems={ctx.problems} />
        </div>
        <div className="hidden border-t border-sand-200 p-4 text-xs text-muted lg:block">
          {ctx.email && <div className="mb-2 truncate">{ctx.email}</div>}
          <div className="flex gap-4">
            <Link href="/app" className="hover:text-fjord-900">Til appen</Link>
            {ctx.email && (
              <form action={signOut}>
                <button className="cursor-pointer hover:text-fjord-900">Logg ut</button>
              </form>
            )}
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
