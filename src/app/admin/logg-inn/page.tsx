import { redirect } from "next/navigation";
import { adminOpenLocally, requirePlatformAdmin } from "@/lib/billing/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin" };

/** Innlogging for plattformadmin med FJORDLY_ADMIN_TOKEN. */
export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ feil?: string }> }) {
  const ok = await requirePlatformAdmin().then(
    () => true,
    () => false,
  );
  if (ok || adminOpenLocally()) redirect("/admin/tilbud");
  const { feil } = await searchParams;
  const configured = (process.env.FJORDLY_ADMIN_TOKEN ?? "").length >= 24;
  return (
    <div className="mx-auto max-w-sm rounded-2xl border border-sand-200 bg-white p-6">
      <h1 className="font-display text-xl font-semibold text-fjord-900">Admin</h1>
      {configured ? (
        <form method="post" action="/api/admin/login" className="mt-4 space-y-3">
          <label className="block text-sm font-medium">
            Admin-token
            <input type="password" name="token" required autoComplete="off" className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm" />
          </label>
          {feil && <p className="rounded-xl bg-rose-50 p-2 text-sm text-rose-700">Feil token.</p>}
          <button type="submit" className="h-9 w-full cursor-pointer rounded-xl bg-fjord-800 text-sm font-medium text-white hover:bg-fjord-700">Logg inn</button>
        </form>
      ) : (
        <p className="mt-3 text-sm text-muted">Admin er ikke satt opp. Sett FJORDLY_ADMIN_TOKEN (minst 24 tegn) på serveren.</p>
      )}
    </div>
  );
}
